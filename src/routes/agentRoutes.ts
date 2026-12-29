import { Router } from 'express';
import { and, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import { agents, favorites, inquiries, notifications, properties } from '../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { requireAdminMfa } from '../middleware/adminMfa.ts';
import { parsePositiveIntId, slugify } from '../utils/propertyMath.ts';
import { enrichProperties } from './propertyHelpers.ts';

export const agentRoutes = Router();

async function getAgentForUser(userId: number) {
  const rows = await db.select().from(agents).where(eq(agents.userId, userId)).limit(1);
  return rows[0] ?? null;
}

agentRoutes.get('/agent/overview', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.appUser!.id;
    const agent = await getAgentForUser(userId);
    const ownerCond = agent
      ? or(eq(properties.ownerUserId, userId), eq(properties.agentId, agent.id))
      : eq(properties.ownerUserId, userId);

    const myProps = await db.select().from(properties).where(ownerCond);
    const propIds = myProps.map((p) => p.id);

    const totalViews = myProps.reduce((acc, p) => acc + (p.viewsCount || 0), 0);
    const pendingCount = myProps.filter((p) => p.status === 'pending').length;
    const activeCount = myProps.filter((p) => ['active', 'approved'].includes(p.status)).length;

    let totalFavorites = 0;
    if (propIds.length > 0) {
      const favRes = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(favorites)
        .where(inArray(favorites.propertyId, propIds));
      totalFavorites = favRes[0]?.count ?? 0;
    }

    let inquiryCount = 0;
    const inqConds = [];
    if (agent) inqConds.push(eq(inquiries.agentId, agent.id));
    if (propIds.length > 0) inqConds.push(inArray(inquiries.propertyId, propIds));
    if (inqConds.length > 0) {
      const inqRes = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(inquiries)
        .where(inqConds.length === 1 ? inqConds[0] : or(...inqConds));
      inquiryCount = inqRes[0]?.count ?? 0;
    }

    res.json({
      agent,
      metrics: {
        totalListings: myProps.length,
        activeListings: activeCount,
        pendingApprovals: pendingCount,
        totalViews,
        totalFavorites,
        totalInquiries: inquiryCount,
      },
    });
  } catch (error) {
    console.error('Agent overview failed:', error);
    res.status(500).json({ error: 'Unable to load agent metrics.' });
  }
});

agentRoutes.get('/agent/properties', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.appUser!.id;
    const agent = await getAgentForUser(userId);
    const ownerCond = agent
      ? or(eq(properties.ownerUserId, userId), eq(properties.agentId, agent.id))
      : eq(properties.ownerUserId, userId);

    const rows = await db
      .select()
      .from(properties)
      .where(ownerCond)
      .orderBy(desc(properties.updatedAt), desc(properties.createdAt));

    const enriched = await enrichProperties(rows, userId, true);
    res.json({ properties: enriched });
  } catch (error) {
    console.error('Agent properties failed:', error);
    res.status(500).json({ error: 'Unable to load your listings.' });
  }
});

agentRoutes.get('/agent/inquiries', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.appUser!.id;
    const agent = await getAgentForUser(userId);
    const myProps = await db
      .select({ id: properties.id })
      .from(properties)
      .where(
        agent
          ? or(eq(properties.ownerUserId, userId), eq(properties.agentId, agent.id))
          : eq(properties.ownerUserId, userId),
      );
    const propIds = myProps.map((p) => p.id);

    const inqConds = [];
    if (agent) inqConds.push(eq(inquiries.agentId, agent.id));
    if (propIds.length > 0) inqConds.push(inArray(inquiries.propertyId, propIds));
    if (inqConds.length === 0) {
      res.json({ inquiries: [] });
      return;
    }

    const rows = await db
      .select({
        id: inquiries.id,
        propertyId: inquiries.propertyId,
        propertyTitle: properties.title,
        propertyRef: properties.referenceCode,
        agentId: inquiries.agentId,
        inquiryType: inquiries.inquiryType,
        name: inquiries.name,
        email: inquiries.email,
        phone: inquiries.phone,
        subject: inquiries.subject,
        message: inquiries.message,
        status: inquiries.status,
        agentResponse: inquiries.agentResponse,
        respondedAt: inquiries.respondedAt,
        createdAt: inquiries.createdAt,
      })
      .from(inquiries)
      .leftJoin(properties, eq(inquiries.propertyId, properties.id))
      .where(inqConds.length === 1 ? inqConds[0] : or(...inqConds))
      .orderBy(desc(inquiries.createdAt));

    res.json({ inquiries: rows });
  } catch (error) {
    console.error('Agent inquiries failed:', error);
    res.status(500).json({ error: 'Unable to load inquiries.' });
  }
});

agentRoutes.patch(
  '/agent/inquiries/:id/respond',
  requireAuth,
  requireAdminMfa,
  async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid inquiry ID.' });
    return;
  }
  const schema = z.object({
    agentResponse: z.string().trim().min(2).max(2000),
    status: z.enum(['in_progress', 'responded', 'closed']).optional().default('responded'),
    },
  );
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please write a valid response message.' });
    return;
  }

  try {
    const userId = req.appUser!.id;
    const isAdmin = ['super_admin', 'admin'].includes(req.appUser!.role);
    const agent = await getAgentForUser(userId);
    const rows = await db.select().from(inquiries).where(eq(inquiries.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    const inq = rows[0];
    let authorized = isAdmin || (agent != null && inq.agentId === agent.id);
    if (!authorized && inq.propertyId) {
      const prop = await db
        .select({ ownerUserId: properties.ownerUserId })
        .from(properties)
        .where(eq(properties.id, inq.propertyId))
        .limit(1);
      if (prop[0]?.ownerUserId === userId) authorized = true;
    }
    if (!authorized) {
      res.status(403).json({ error: 'You are not authorized to respond to this inquiry.' });
      return;
    }

    const updated = await db
      .update(inquiries)
      .set({
        agentResponse: parsed.data.agentResponse,
        status: parsed.data.status,
        respondedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(inquiries.id, id))
      .returning();

    if (inq.userId) {
      await db.insert(notifications).values({
        userId: inq.userId,
        title: 'Inquiry Response Received',
        message: `An advisor responded to your inquiry: "${inq.subject || 'Property Inquiry'}"`,
        type: 'inquiry',
        linkUrl: '/dashboard',
      });
    }

    res.json({ inquiry: updated[0] });
  } catch (error) {
    console.error('Inquiry response failed:', error);
    res.status(500).json({ error: 'Unable to save response.' });
  }
});

agentRoutes.put('/agent/profile', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    displayName: z.string().trim().min(2).max(120),
    designation: z.string().trim().min(2).max(120),
    experienceYears: z.coerce.number().int().min(0).max(60),
    phone: z.string().trim().max(40).optional().default(''),
    whatsapp: z.string().trim().max(40).optional().default(''),
    city: z.string().trim().max(80).optional().default(''),
    bio: z.string().trim().max(1500).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide valid advisor profile details.' });
    return;
  }

  try {
    const existing = await getAgentForUser(req.appUser!.id);
    if (existing) {
      const updated = await db
        .update(agents)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(agents.id, existing.id))
        .returning();
      res.json({ agent: updated[0] });
      return;
    }

    const baseSlug = slugify(parsed.data.displayName);
    const created = await db
      .insert(agents)
      .values({
        userId: req.appUser!.id,
        slug: `${baseSlug}-${req.appUser!.id}`,
        email: req.appUser!.email,
        avatarUrl: req.appUser!.avatarUrl || '',
        ...parsed.data,
        isVerified: false,
        isFeatured: false,
        status: 'active',
      })
      .returning();

    res.status(201).json({ agent: created[0] });
  } catch (error) {
    console.error('Agent profile save failed:', error);
    res.status(500).json({ error: 'Unable to save advisor profile.' });
  }
});
