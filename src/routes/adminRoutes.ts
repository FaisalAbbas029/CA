import { Router } from 'express';
import { desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  agents,
  auditLogs,
  blogPosts,
  inquiries,
  locations,
  notifications,
  properties,
  propertyCategories,
  reviews,
  testimonials,
  users,
  websiteSettings,
} from '../db/schema.ts';
import { requireAuth, requireRoles, type AuthRequest } from '../middleware/auth.ts';
import { requireAdminMfa } from '../middleware/adminMfa.ts';
import { logAuditEvent } from '../services/audit.ts';
import { isSafeHttpUrl, parsePositiveIntId, slugify } from '../utils/propertyMath.ts';
import { enrichProperties } from './propertyHelpers.ts';

export const adminRoutes = Router();

adminRoutes.use(requireAuth, requireRoles('super_admin', 'admin'), requireAdminMfa);

// Dashboard overview + analytics
adminRoutes.get('/dashboard', async (_req: AuthRequest, res) => {
  try {
    const [
      allProps,
      catRows,
      userCountRes,
      agentCountRes,
      inquiryRows,
      recentAudits,
      recentUsers,
    ] = await Promise.all([
      db.select().from(properties).orderBy(desc(properties.createdAt)),
      db.select().from(propertyCategories),
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      db.select({ count: sql<number>`count(*)::int` }).from(agents),
      db
        .select({
          id: inquiries.id,
          name: inquiries.name,
          email: inquiries.email,
          subject: inquiries.subject,
          status: inquiries.status,
          inquiryType: inquiries.inquiryType,
          createdAt: inquiries.createdAt,
        })
        .from(inquiries)
        .orderBy(desc(inquiries.createdAt)),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(10),
      db
        .select({ id: users.id, createdAt: users.createdAt })
        .from(users)
        .orderBy(desc(users.createdAt))
        .limit(200),
    ]);

    const statusCounts: Record<string, number> = {};
    const listingTypeCounts: Record<string, number> = { sale: 0, rent: 0, commercial: 0 };
    const categoryCounts: Record<number, number> = {};
    const monthlyTrend: Record<string, { month: string; listings: number; sale: number; rent: number }> = {};

    for (const p of allProps) {
      statusCounts[p.status] = (statusCounts[p.status] || 0) + 1;
      listingTypeCounts[p.listingType] = (listingTypeCounts[p.listingType] || 0) + 1;
      categoryCounts[p.categoryId] = (categoryCounts[p.categoryId] || 0) + 1;
      const dt = new Date(p.createdAt);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const label = dt.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      if (!monthlyTrend[key]) monthlyTrend[key] = { month: label, listings: 0, sale: 0, rent: 0 };
      monthlyTrend[key].listings += 1;
      if (p.listingType === 'sale') monthlyTrend[key].sale += 1;
      if (p.listingType === 'rent') monthlyTrend[key].rent += 1;
    }

    const userMonthly: Record<string, { month: string; users: number }> = {};
    for (const u of recentUsers) {
      const dt = new Date(u.createdAt);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const label = dt.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      if (!userMonthly[key]) userMonthly[key] = { month: label, users: 0 };
      userMonthly[key].users += 1;
    }

    const categoryDistribution = catRows
      .map((c) => ({ name: c.name, count: categoryCounts[c.id] || 0 }))
      .filter((c) => c.count > 0);

    res.json({
      metrics: {
        totalProperties: allProps.length,
        activeListings: (statusCounts['active'] || 0) + (statusCounts['approved'] || 0),
        pendingApprovals: statusCounts['pending'] || 0,
        soldProperties: statusCounts['sold'] || 0,
        rentedProperties: statusCounts['rented'] || 0,
        totalUsers: userCountRes[0]?.count ?? 0,
        totalAgents: agentCountRes[0]?.count ?? 0,
        totalInquiries: inquiryRows.length,
      },
      charts: {
        listingTrends: Object.entries(monthlyTrend)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([, v]) => v),
        listingTypes: [
          { name: 'For Sale', count: listingTypeCounts['sale'] || 0 },
          { name: 'For Rent', count: listingTypeCounts['rent'] || 0 },
          { name: 'Commercial', count: listingTypeCounts['commercial'] || 0 },
        ],
        categoryDistribution,
        userTrends: Object.entries(userMonthly)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([, v]) => v),
      },
      recentInquiries: inquiryRows.slice(0, 6),
      recentActivities: recentAudits,
    });
  } catch (error) {
    console.error('Admin dashboard failed:', error);
    res.status(500).json({ error: 'Unable to load admin overview.' });
  }
});

// Properties Management
adminRoutes.get('/properties', async (req: AuthRequest, res) => {
  try {
    const statusFilter = String(req.query['status'] || '').trim();
    const rows = statusFilter
      ? await db
          .select()
          .from(properties)
          .where(eq(properties.status, statusFilter))
          .orderBy(desc(properties.createdAt))
      : await db.select().from(properties).orderBy(desc(properties.createdAt));

    const enriched = await enrichProperties(rows, req.appUser?.id, true);
    res.json({ properties: enriched });
  } catch (error) {
    console.error('Admin properties failed:', error);
    res.status(500).json({ error: 'Unable to load properties.' });
  }
});

adminRoutes.patch('/properties/:id/approve', async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid property ID.' });
    return;
  }
  try {
    const updated = await db
      .update(properties)
      .set({ status: 'active', isVerified: true, rejectionReason: '', updatedAt: new Date() })
      .where(eq(properties.id, id))
      .returning();
    if (updated.length === 0) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    const p = updated[0];
    if (p.ownerUserId) {
      await db.insert(notifications).values({
        userId: p.ownerUserId,
        title: 'Property Approved',
        message: `${p.title} (${p.referenceCode}) is now live on the marketplace.`,
        type: 'approval',
        linkUrl: `/properties/${p.slug}`,
      });
    }
    await logAuditEvent({
      actorUserId: req.appUser!.id,
      actorEmail: req.appUser!.email,
      action: 'property.approve',
      entityType: 'property',
      entityId: id,
      details: { referenceCode: p.referenceCode },
      ipAddress: req.ip,
    });
    res.json({ property: p });
  } catch (error) {
    console.error('Approve property failed:', error);
    res.status(500).json({ error: 'Unable to approve property.' });
  }
});

adminRoutes.patch('/properties/:id/reject', async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid property ID.' });
    return;
  }
  const reason = String(req.body?.reason || '').trim().slice(0, 500) || 'Did not meet listing requirements.';
  try {
    const updated = await db
      .update(properties)
      .set({ status: 'rejected', rejectionReason: reason, updatedAt: new Date() })
      .where(eq(properties.id, id))
      .returning();
    if (updated.length === 0) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    const p = updated[0];
    if (p.ownerUserId) {
      await db.insert(notifications).values({
        userId: p.ownerUserId,
        title: 'Listing Rejected',
        message: `${p.title} (${p.referenceCode}) requires updates: ${reason}`,
        type: 'approval',
        linkUrl: '/agent',
      });
    }
    await logAuditEvent({
      actorUserId: req.appUser!.id,
      actorEmail: req.appUser!.email,
      action: 'property.reject',
      entityType: 'property',
      entityId: id,
      details: { referenceCode: p.referenceCode, reason },
      ipAddress: req.ip,
    });
    res.json({ property: p });
  } catch (error) {
    console.error('Reject property failed:', error);
    res.status(500).json({ error: 'Unable to reject property.' });
  }
});

adminRoutes.patch('/properties/:id/flags', async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid property ID.' });
    return;
  }
  const schema = z.object({
    isFeatured: z.boolean().optional(),
    isVerified: z.boolean().optional(),
    status: z
      .enum(['draft', 'pending', 'approved', 'rejected', 'active', 'sold', 'rented', 'expired', 'archived'])
      .optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid property flag update.' });
    return;
  }
  try {
    const updated = await db
      .update(properties)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(properties.id, id))
      .returning();
    if (updated.length === 0) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    await logAuditEvent({
      actorUserId: req.appUser!.id,
      actorEmail: req.appUser!.email,
      action: 'property.update_flags',
      entityType: 'property',
      entityId: id,
      details: parsed.data,
      ipAddress: req.ip,
    });
    res.json({ property: updated[0] });
  } catch (error) {
    console.error('Update property flags failed:', error);
    res.status(500).json({ error: 'Unable to update property status.' });
  }
});

// Categories CRUD
adminRoutes.get('/categories', async (_req, res) => {
  const rows = await db.select().from(propertyCategories).orderBy(propertyCategories.sortOrder, propertyCategories.name);
  res.json({ categories: rows });
});

adminRoutes.post('/categories', async (req: AuthRequest, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(300).optional().default(''),
    iconName: z.string().trim().max(40).optional().default('Home'),
    sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
    isActive: z.boolean().optional().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid category details.' });
    return;
  }
  try {
    const slug = slugify(parsed.data.name);
    const inserted = await db
      .insert(propertyCategories)
      .values({ ...parsed.data, slug })
      .returning();
    await logAuditEvent({
      actorUserId: req.appUser!.id,
      actorEmail: req.appUser!.email,
      action: 'category.create',
      entityType: 'category',
      entityId: inserted[0].id,
      details: { name: parsed.data.name },
      ipAddress: req.ip,
    });
    res.status(201).json({ category: inserted[0] });
  } catch (error) {
    console.error('Category create failed:', error);
    res.status(500).json({ error: 'Unable to create category (name may already exist).' });
  }
});

adminRoutes.delete('/categories/:id', async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid category ID.' });
    return;
  }
  try {
    await db.delete(propertyCategories).where(eq(propertyCategories.id, id));
    res.json({ deleted: true });
  } catch {
    res.status(400).json({ error: 'Cannot delete a category currently assigned to existing properties.' });
  }
});

// Locations CRUD
adminRoutes.get('/locations', async (_req, res) => {
  const rows = await db.select().from(locations).orderBy(locations.city);
  res.json({ locations: rows });
});

adminRoutes.post('/locations', async (req: AuthRequest, res) => {
  const schema = z.object({
    country: z.string().trim().min(2).max(80),
    stateProvince: z.string().trim().max(80).optional().default(''),
    city: z.string().trim().min(2).max(80),
    neighborhood: z.string().trim().max(100).optional().default(''),
    description: z.string().trim().max(300).optional().default(''),
    latitude: z.union([z.coerce.number().min(-90).max(90), z.literal(''), z.null()]).optional(),
    longitude: z.union([z.coerce.number().min(-180).max(180), z.literal(''), z.null()]).optional(),
    isPopular: z.boolean().optional().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid location details.' });
    return;
  }
  try {
    const d = parsed.data;
    const slug = slugify(`${d.city}-${d.neighborhood || d.stateProvince || d.country}`);
    const inserted = await db
      .insert(locations)
      .values({
        slug,
        country: d.country,
        stateProvince: d.stateProvince,
        city: d.city,
        neighborhood: d.neighborhood,
        description: d.description,
        latitude: d.latitude !== '' && d.latitude != null ? String(d.latitude) : null,
        longitude: d.longitude !== '' && d.longitude != null ? String(d.longitude) : null,
        isPopular: d.isPopular,
      })
      .returning();
    await logAuditEvent({
      actorUserId: req.appUser!.id,
      actorEmail: req.appUser!.email,
      action: 'location.create',
      entityType: 'location',
      entityId: inserted[0].id,
      details: { city: d.city, neighborhood: d.neighborhood },
      ipAddress: req.ip,
    });
    res.status(201).json({ location: inserted[0] });
  } catch (error) {
    console.error('Location create failed:', error);
    res.status(500).json({ error: 'Unable to create location.' });
  }
});

adminRoutes.delete('/locations/:id', async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid location ID.' });
    return;
  }
  try {
    await db.delete(locations).where(eq(locations.id, id));
    res.json({ deleted: true });
  } catch {
    res.status(400).json({ error: 'Cannot delete a location linked to existing properties.' });
  }
});

// Agents management
adminRoutes.get('/agents', async (_req, res) => {
  const rows = await db.select().from(agents).orderBy(desc(agents.createdAt));
  res.json({ agents: rows });
});

adminRoutes.post('/agents', async (req: AuthRequest, res) => {
  const schema = z.object({
    displayName: z.string().trim().min(2).max(120),
    designation: z.string().trim().min(2).max(120),
    experienceYears: z.coerce.number().int().min(0).max(60).default(1),
    phone: z.string().trim().max(40).optional().default(''),
    whatsapp: z.string().trim().max(40).optional().default(''),
    email: z.string().trim().email(),
    city: z.string().trim().max(80).optional().default(''),
    bio: z.string().trim().max(1500).optional().default(''),
    isVerified: z.boolean().optional().default(false),
    isFeatured: z.boolean().optional().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid agent profile.' });
    return;
  }
  try {
    const slug = `${slugify(parsed.data.displayName)}-${Date.now().toString().slice(-4)}`;
    const inserted = await db.insert(agents).values({ ...parsed.data, slug }).returning();
    await logAuditEvent({
      actorUserId: req.appUser!.id,
      actorEmail: req.appUser!.email,
      action: 'agent.create',
      entityType: 'agent',
      entityId: inserted[0].id,
      details: { displayName: parsed.data.displayName },
      ipAddress: req.ip,
    });
    res.status(201).json({ agent: inserted[0] });
  } catch (error) {
    console.error('Agent create failed:', error);
    res.status(500).json({ error: 'Unable to create agent profile.' });
  }
});

adminRoutes.patch('/agents/:id', async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid agent ID.' });
    return;
  }
  const schema = z.object({
    isVerified: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    status: z.enum(['active', 'suspended']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid agent update.' });
    return;
  }
  const updated = await db
    .update(agents)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(agents.id, id))
    .returning();
  await logAuditEvent({
    actorUserId: req.appUser!.id,
    actorEmail: req.appUser!.email,
    action: 'agent.update',
    entityType: 'agent',
    entityId: id,
    details: parsed.data,
    ipAddress: req.ip,
  });
  res.json({ agent: updated[0] });
});

// Users & Roles
adminRoutes.get('/users', async (_req, res) => {
  const rows = await db
    .select({
      id: users.id,
      uid: users.uid,
      email: users.email,
      fullName: users.fullName,
      phone: users.phone,
      avatarUrl: users.avatarUrl,
      role: users.role,
      status: users.status,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt));
  res.json({ users: rows });
});

adminRoutes.patch('/users/:id', async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }
  const schema = z.object({
    role: z.enum(['super_admin', 'admin', 'agent', 'customer']).optional(),
    status: z.enum(['active', 'inactive', 'suspended']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid user update.' });
    return;
  }

  const targetRows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (targetRows.length === 0) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const target = targetRows[0];

  // Prevent self-suspension or accidental self-demotion from admin access
  if (id === req.appUser!.id) {
    if (parsed.data.status && parsed.data.status !== 'active') {
      res.status(400).json({ error: 'You cannot suspend or deactivate your own account.' });
      return;
    }
    if (parsed.data.role && !['super_admin', 'admin'].includes(parsed.data.role)) {
      res.status(400).json({ error: 'You cannot remove your own administrator access.' });
      return;
    }
  }

  // Only super_admin may grant/modify admin or super_admin roles or touch existing admin accounts
  const touchesPrivilegedRole =
    (parsed.data.role && ['super_admin', 'admin'].includes(parsed.data.role)) ||
    ['super_admin', 'admin'].includes(target.role);
  if (touchesPrivilegedRole && req.appUser!.role !== 'super_admin') {
    res.status(403).json({ error: 'Only a Super Admin can modify administrator accounts.' });
    return;
  }

  const updated = await db
    .update(users)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(users.id, id))
    .returning({
      id: users.id,
      uid: users.uid,
      email: users.email,
      fullName: users.fullName,
      phone: users.phone,
      avatarUrl: users.avatarUrl,
      role: users.role,
      status: users.status,
      updatedAt: users.updatedAt,
    });
  if (updated.length === 0) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  await logAuditEvent({
    actorUserId: req.appUser!.id,
    actorEmail: req.appUser!.email,
    action: 'user.update',
    entityType: 'user',
    entityId: id,
    details: parsed.data,
    ipAddress: req.ip,
  });
  res.json({ user: updated[0] });
});

// Inquiries management
adminRoutes.get('/inquiries', async (_req, res) => {
  const rows = await db
    .select({
      id: inquiries.id,
      propertyId: inquiries.propertyId,
      propertyTitle: properties.title,
      propertyRef: properties.referenceCode,
      agentId: inquiries.agentId,
      agentName: agents.displayName,
      inquiryType: inquiries.inquiryType,
      name: inquiries.name,
      email: inquiries.email,
      phone: inquiries.phone,
      subject: inquiries.subject,
      message: inquiries.message,
      status: inquiries.status,
      agentResponse: inquiries.agentResponse,
      createdAt: inquiries.createdAt,
    })
    .from(inquiries)
    .leftJoin(properties, eq(inquiries.propertyId, properties.id))
    .leftJoin(agents, eq(inquiries.agentId, agents.id))
    .orderBy(desc(inquiries.createdAt));

  res.json({ inquiries: rows });
});

adminRoutes.patch('/inquiries/:id', async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid inquiry ID.' });
    return;
  }
  const schema = z.object({
    status: z.enum(['new', 'in_progress', 'responded', 'closed']).optional(),
    agentId: z.coerce.number().int().positive().nullable().optional(),
    agentResponse: z.string().trim().max(2000).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid inquiry update.' });
    return;
  }
  const updated = await db
    .update(inquiries)
    .set({
      ...parsed.data,
      respondedAt: parsed.data.agentResponse ? new Date() : undefined,
      updatedAt: new Date(),
    })
    .where(eq(inquiries.id, id))
    .returning();
  await logAuditEvent({
    actorUserId: req.appUser!.id,
    actorEmail: req.appUser!.email,
    action: 'inquiry.update',
    entityType: 'inquiry',
    entityId: id,
    details: { status: parsed.data.status, agentId: parsed.data.agentId },
    ipAddress: req.ip,
  });
  res.json({ inquiry: updated[0] });
});

// Reviews moderation
adminRoutes.get('/reviews', async (_req, res) => {
  const rows = await db
    .select({
      id: reviews.id,
      propertyId: reviews.propertyId,
      propertyTitle: properties.title,
      authorName: reviews.authorName,
      rating: reviews.rating,
      comment: reviews.comment,
      status: reviews.status,
      createdAt: reviews.createdAt,
    })
    .from(reviews)
    .leftJoin(properties, eq(reviews.propertyId, properties.id))
    .orderBy(desc(reviews.createdAt));
  res.json({ reviews: rows });
});

adminRoutes.patch('/reviews/:id', async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid review ID.' });
    return;
  }
  const status = req.body?.status;
  if (!['approved', 'pending', 'rejected'].includes(status)) {
    res.status(400).json({ error: 'Invalid review status.' });
    return;
  }
  const updated = await db.update(reviews).set({ status }).where(eq(reviews.id, id)).returning();
  res.json({ review: updated[0] });
});

// Testimonials CRUD
adminRoutes.get('/testimonials', async (_req, res) => {
  const rows = await db.select().from(testimonials).orderBy(testimonials.sortOrder, desc(testimonials.createdAt));
  res.json({ testimonials: rows });
});

adminRoutes.post('/testimonials', async (req: AuthRequest, res) => {
  const schema = z.object({
    authorName: z.string().trim().min(2).max(100),
    roleTitle: z.string().trim().min(2).max(100),
    organization: z.string().trim().max(120).optional().default(''),
    quote: z.string().trim().min(10).max(800),
    rating: z.coerce.number().int().min(1).max(5).default(5),
    isActive: z.boolean().optional().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid testimonial details.' });
    return;
  }
  const inserted = await db.insert(testimonials).values(parsed.data).returning();
  res.status(201).json({ testimonial: inserted[0] });
});

adminRoutes.delete('/testimonials/:id', async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid testimonial ID.' });
    return;
  }
  await db.delete(testimonials).where(eq(testimonials.id, id));
  res.json({ deleted: true });
});

// Blog CRUD
adminRoutes.get('/blog', async (_req, res) => {
  const rows = await db.select().from(blogPosts).orderBy(desc(blogPosts.createdAt));
  res.json({ posts: rows });
});

adminRoutes.post('/blog', async (req: AuthRequest, res) => {
  const schema = z.object({
    title: z.string().trim().min(4).max(160),
    excerpt: z.string().trim().min(10).max(400),
    content: z.string().trim().min(20).max(12000),
    coverImageUrl: z
      .string()
      .trim()
      .optional()
      .default('')
      .refine((v) => !v || isSafeHttpUrl(v), 'Invalid image URL.'),
    authorName: z.string().trim().min(2).max(100),
    category: z.string().trim().min(2).max(60).default('Market Notes'),
    status: z.enum(['draft', 'published']).default('published'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid article fields.' });
    return;
  }
  const slug = `${slugify(parsed.data.title)}-${Date.now().toString().slice(-4)}`;
  const inserted = await db
    .insert(blogPosts)
    .values({ ...parsed.data, slug, publishedAt: parsed.data.status === 'published' ? new Date() : null })
    .returning();
  res.status(201).json({ post: inserted[0] });
});

adminRoutes.delete('/blog/:id', async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid article ID.' });
    return;
  }
  await db.delete(blogPosts).where(eq(blogPosts.id, id));
  res.json({ deleted: true });
});

// Notifications broadcast
adminRoutes.post('/notifications/broadcast', async (req: AuthRequest, res) => {
  const schema = z.object({
    title: z.string().trim().min(3).max(120),
    message: z.string().trim().min(5).max(500),
    type: z.enum(['info', 'alert', 'approval']).default('info'),
    linkUrl: z
      .string()
      .trim()
      .max(200)
      .optional()
      .default('/properties')
      .refine((v) => !v || isSafeHttpUrl(v), 'Notification link must be a safe URL or relative path.'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid notification title, message, and safe link.' });
    return;
  }
  const allUsers = await db.select({ id: users.id }).from(users);
  if (allUsers.length > 0) {
    await db
      .insert(notifications)
      .values(allUsers.map((u) => ({ userId: u.id, ...parsed.data })));
  }
  await logAuditEvent({
    actorUserId: req.appUser!.id,
    actorEmail: req.appUser!.email,
    action: 'notification.broadcast',
    entityType: 'notification',
    details: { recipientCount: allUsers.length, title: parsed.data.title },
    ipAddress: req.ip,
  });
  res.status(201).json({ sent: allUsers.length });
});

// Website Settings (CMS)
adminRoutes.get('/settings', async (_req, res) => {
  const rows = await db.select().from(websiteSettings);
  res.json({ settings: rows });
});

adminRoutes.put('/settings/:key', async (req: AuthRequest, res) => {
  const key = req.params['key'];
  if (!['brand', 'hero', 'about', 'seo'].includes(key)) {
    res.status(400).json({ error: 'Unsupported settings key.' });
    return;
  }
  const rawValue = req.body?.value;
  if (!rawValue || typeof rawValue !== 'object' || Array.isArray(rawValue)) {
    res.status(400).json({ error: 'Settings payload must be an object.' });
    return;
  }

  // Validate URL fields across all settings objects to prevent unsafe schemes
  const urlKeys = new Set([
    'logoUrl',
    'websiteUrl',
    'googleBusinessProfileUrl',
    'heroImageUrl',
    'linkedin',
    'instagram',
    'facebook',
    'youtube',
  ]);
  const validateUrls = (obj: Record<string, unknown>): boolean => {
    for (const [k, v] of Object.entries(obj)) {
      if (urlKeys.has(k) && typeof v === 'string' && v.trim() !== '' && !isSafeHttpUrl(v.trim())) {
        return false;
      }
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        if (!validateUrls(v as Record<string, unknown>)) return false;
      }
    }
    return true;
  };
  if (!validateUrls(rawValue as Record<string, unknown>)) {
    res.status(400).json({ error: 'One or more URL fields contain an invalid or unsafe link.' });
    return;
  }

  const upserted = await db
    .insert(websiteSettings)
    .values({ key, value: rawValue as Record<string, unknown>, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: websiteSettings.key,
      set: { value: rawValue as Record<string, unknown>, updatedAt: new Date() },
    })
    .returning();

  await logAuditEvent({
    actorUserId: req.appUser!.id,
    actorEmail: req.appUser!.email,
    action: 'settings.update',
    entityType: 'website_settings',
    entityId: key,
    ipAddress: req.ip,
  });
  res.json({ setting: upserted[0] });
});

// Audit Logs
adminRoutes.get('/audit-logs', async (_req, res) => {
  const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(100);
  res.json({ logs: rows });
});
