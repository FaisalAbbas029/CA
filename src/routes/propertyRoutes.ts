import { Router, type NextFunction, type Response } from 'express';
import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  agents,
  locations,
  notifications,
  properties,
  propertyAmenities,
  propertyCategories,
  propertyImages,
  recentlyViewed,
  reviews,
  users,
} from '../db/schema.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { requireAdminMfa } from '../middleware/adminMfa.ts';
import { logAuditEvent } from '../services/audit.ts';
import { getPublicPropertyCategory } from '../utils/propertyCategories.ts';
import {
  getDemoProperty,
  getDemoProperties,
  getFeaturedDemoProperties,
  getSimilarDemoProperties,
  isDemoModeEnabled,
} from '../services/demoCatalog.ts';
import { escapeLikePattern, parsePositiveIntId, slugify } from '../utils/propertyMath.ts';
import {
  createPropertySchema,
  enrichProperties,
  getActivePublicCategoryRows,
  generateUniqueReferenceCode,
} from './propertyHelpers.ts';

export const propertyRoutes = Router();

async function optionalPublicAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (isDemoModeEnabled()) {
    next();
    return;
  }
  await optionalAuth(req, res, next);
}

propertyRoutes.get('/properties/featured', optionalPublicAuth, async (req: AuthRequest, res) => {
  if (isDemoModeEnabled()) {
    res.json(getFeaturedDemoProperties(req.query['limit']));
    return;
  }

  try {
    const categoryRows = await getActivePublicCategoryRows();
    const categoryIds = categoryRows.map((category) => category.id);
    if (categoryIds.length === 0) {
      res.json({ properties: [] });
      return;
    }
    const limit = Math.min(12, Math.max(1, Number(req.query['limit'] || 6)));
    const rows = await db
      .select()
      .from(properties)
      .where(
        and(
          inArray(properties.status, ['active', 'approved']),
          eq(properties.isFeatured, true),
          inArray(properties.categoryId, categoryIds),
        ),
      )
      .orderBy(desc(properties.viewsCount), desc(properties.createdAt))
      .limit(limit);

    const enriched = await enrichProperties(rows, req.appUser?.id, false);
    res.json({ properties: enriched });
  } catch (error) {
    console.error('Failed to fetch featured properties:', error);
    res.status(500).json({ error: 'Unable to load featured properties.' });
  }
});

propertyRoutes.get('/properties', optionalPublicAuth, async (req: AuthRequest, res) => {
  if (isDemoModeEnabled()) {
    res.json(getDemoProperties(req.query));
    return;
  }

  try {
    const q = String(req.query['q'] || '').trim();
    const listingType = String(req.query['listingType'] || '').trim();
    const categorySlug = String(req.query['category'] || '').trim();
    const locationSlug = String(req.query['location'] || '').trim();
    const minPrice = req.query['minPrice'] ? Number(req.query['minPrice']) : null;
    const maxPrice = req.query['maxPrice'] ? Number(req.query['maxPrice']) : null;
    const minArea = req.query['minArea'] ? Number(req.query['minArea']) : null;
    const maxArea = req.query['maxArea'] ? Number(req.query['maxArea']) : null;
    const bedrooms = req.query['bedrooms'] ? Number(req.query['bedrooms']) : null;
    const bathrooms = req.query['bathrooms'] ? Number(req.query['bathrooms']) : null;
    const furnishing = String(req.query['furnishing'] || '').trim();
    const verifiedOnly = req.query['verified'] === 'true';
    const featuredOnly = req.query['featured'] === 'true';
    const sort = String(req.query['sort'] || 'newest').trim();
    const page = Math.max(1, Number(req.query['page'] || 1));
    const pageSize = Math.min(36, Math.max(1, Number(req.query['pageSize'] || 9)));
    const categoryRows = await getActivePublicCategoryRows();
    const publicCategoryIds = categoryRows.map((category) => category.id);
    if (publicCategoryIds.length === 0) {
      res.json({ properties: [], total: 0, page, pageSize, totalPages: 1 });
      return;
    }

    const conditions = [
      inArray(properties.status, ['active', 'approved']),
      inArray(properties.categoryId, publicCategoryIds),
    ];

    if (listingType && ['sale', 'rent', 'commercial'].includes(listingType)) {
      conditions.push(eq(properties.listingType, listingType));
    }

    if (categorySlug) {
      const requestedCategory = getPublicPropertyCategory(categorySlug);
      const categoryIds = requestedCategory
        ? categoryRows
            .filter((category) => getPublicPropertyCategory(category.slug)?.slug === requestedCategory.slug)
            .map((category) => category.id)
        : [];
      if (categoryIds.length === 0) {
        res.json({ properties: [], total: 0, page, pageSize, totalPages: 1 });
        return;
      }
      conditions.push(inArray(properties.categoryId, categoryIds));
    }

    if (locationSlug) {
      const safeLoc = escapeLikePattern(locationSlug);
      const loc = await db
        .select({ id: locations.id })
        .from(locations)
        .where(
          or(
            eq(locations.slug, locationSlug),
            ilike(locations.city, `%${safeLoc}%`),
            ilike(locations.neighborhood, `%${safeLoc}%`),
          ),
        );
      if (loc.length === 0) {
        res.json({ properties: [], total: 0, page, pageSize, totalPages: 1 });
        return;
      }
      conditions.push(inArray(properties.locationId, loc.map((l) => l.id)));
    }

    if (q) {
      const safeQ = escapeLikePattern(q);
      const matchingLocs = await db
        .select({ id: locations.id })
        .from(locations)
        .where(or(ilike(locations.city, `%${safeQ}%`), ilike(locations.neighborhood, `%${safeQ}%`)));

      const textConds = [
        ilike(properties.title, `%${safeQ}%`),
        ilike(properties.address, `%${safeQ}%`),
        ilike(properties.referenceCode, `%${safeQ}%`),
      ];
      if (matchingLocs.length > 0) {
        textConds.push(inArray(properties.locationId, matchingLocs.map((l) => l.id)));
      }
      conditions.push(or(...textConds)!);
    }

    if (minPrice !== null && Number.isFinite(minPrice) && minPrice > 0) {
      conditions.push(gte(sql`(${properties.price})::numeric`, minPrice));
    }
    if (maxPrice !== null && Number.isFinite(maxPrice) && maxPrice > 0) {
      conditions.push(lte(sql`(${properties.price})::numeric`, maxPrice));
    }
    if (minArea !== null && Number.isFinite(minArea) && minArea > 0) {
      conditions.push(gte(sql`(${properties.area})::numeric`, minArea));
    }
    if (maxArea !== null && Number.isFinite(maxArea) && maxArea > 0) {
      conditions.push(lte(sql`(${properties.area})::numeric`, maxArea));
    }
    if (bedrooms !== null && Number.isFinite(bedrooms) && bedrooms > 0) {
      conditions.push(gte(properties.bedrooms, bedrooms));
    }
    if (bathrooms !== null && Number.isFinite(bathrooms) && bathrooms > 0) {
      conditions.push(gte(properties.bathrooms, bathrooms));
    }
    if (furnishing && ['furnished', 'semi_furnished', 'unfurnished'].includes(furnishing)) {
      conditions.push(eq(properties.furnishingStatus, furnishing));
    }
    if (verifiedOnly) {
      conditions.push(eq(properties.isVerified, true));
    }
    if (featuredOnly) {
      conditions.push(eq(properties.isFeatured, true));
    }

    const whereClause = and(...conditions);
    const orderByClause =
      sort === 'price_asc'
        ? asc(sql`(${properties.price})::numeric`)
        : sort === 'price_desc'
          ? desc(sql`(${properties.price})::numeric`)
          : sort === 'popular'
            ? desc(properties.viewsCount)
            : desc(properties.createdAt);

    const [totalRows, rows] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(properties).where(whereClause),
      db
        .select()
        .from(properties)
        .where(whereClause)
        .orderBy(orderByClause, desc(properties.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
    ]);

    const total = totalRows[0]?.count ?? 0;
    const enriched = await enrichProperties(rows, req.appUser?.id, false);
    res.json({
      properties: enriched,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
  } catch (error) {
    console.error('Failed to search properties:', error);
    res.status(500).json({ error: 'Unable to load properties.' });
  }
});

propertyRoutes.get('/properties/:idOrSlug', optionalPublicAuth, requireAdminMfa, async (req: AuthRequest, res) => {
  if (isDemoModeEnabled()) {
    const property = getDemoProperty(req.params['idOrSlug']);
    if (!property) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    res.json({
      property,
      similar: getSimilarDemoProperties(property),
      reviews: [],
      demoMode: true,
    });
    return;
  }

  try {
    const param = req.params['idOrSlug'];
    const isNum = /^\d+$/.test(param);
    const rows = await db
      .select()
      .from(properties)
      .where(isNum ? eq(properties.id, Number(param)) : eq(properties.slug, param))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    const prop = rows[0];
    const categoryRows = await getActivePublicCategoryRows();
    if (!categoryRows.some((category) => category.id === prop.categoryId)) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    const isPublic = ['active', 'approved', 'sold', 'rented'].includes(prop.status);
    let isPrivileged = Boolean(
      req.appUser &&
        (['super_admin', 'admin'].includes(req.appUser.role) || prop.ownerUserId === req.appUser.id),
    );
    if (!isPrivileged && req.appUser && prop.agentId) {
      const linkedAgent = await db
        .select({ id: agents.id })
        .from(agents)
        .where(and(eq(agents.id, prop.agentId), eq(agents.userId, req.appUser.id)))
        .limit(1);
      if (linkedAgent.length > 0) isPrivileged = true;
    }

    if (!isPublic && !isPrivileged) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    // Increment views and record recently viewed asynchronously
    void db
      .update(properties)
      .set({ viewsCount: sql`${properties.viewsCount} + 1` })
      .where(eq(properties.id, prop.id))
      .catch((e) => console.error('View increment failed:', e));

    if (req.appUser) {
      void db
        .insert(recentlyViewed)
        .values({ userId: req.appUser.id, propertyId: prop.id, viewedAt: new Date() })
        .onConflictDoUpdate({
          target: [recentlyViewed.userId, recentlyViewed.propertyId],
          set: { viewedAt: new Date() },
        })
        .catch((e) => console.error('Recently viewed upsert failed:', e));
    }

    const [enriched] = await enrichProperties([prop], req.appUser?.id, true);
    const [similarRows, reviewRows] = await Promise.all([
      db
        .select()
        .from(properties)
        .where(
          and(
            eq(properties.categoryId, prop.categoryId),
            inArray(properties.status, ['active', 'approved']),
            sql`${properties.id} <> ${prop.id}`,
          ),
        )
        .orderBy(desc(properties.isFeatured), desc(properties.createdAt))
        .limit(3),
      db
        .select()
        .from(reviews)
        .where(and(eq(reviews.propertyId, prop.id), eq(reviews.status, 'approved')))
        .orderBy(desc(reviews.createdAt)),
    ]);

    const similar = await enrichProperties(similarRows, req.appUser?.id, false);
    res.json({ property: enriched, similar, reviews: reviewRows });
  } catch (error) {
    console.error('Failed to fetch property detail:', error);
    res.status(500).json({ error: 'Unable to load property details.' });
  }
});

propertyRoutes.post('/properties', requireAuth, requireAdminMfa, async (req: AuthRequest, res) => {
  const parsed = createPropertySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please review the property form for invalid or missing fields.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const data = parsed.data;
    const isAdmin = ['super_admin', 'admin'].includes(req.appUser!.role);

    // Only admins may assign listings to an arbitrary agentId; others bind strictly to their own profile
    let resolvedAgentId: number | null = isAdmin ? (data.agentId ?? null) : null;
    if (!resolvedAgentId) {
      const ownAgent = await db
        .select({ id: agents.id })
        .from(agents)
        .where(eq(agents.userId, req.appUser!.id))
        .limit(1);
      if (ownAgent.length > 0) {
        resolvedAgentId = ownAgent[0].id;
      }
    }

    const referenceCode = await generateUniqueReferenceCode();
    const baseSlug = slugify(data.title);
    const uniqueSlug = `${baseSlug}-${referenceCode.toLowerCase()}`;

    // Non-admin submissions always enter pending review (unless explicitly draft)
    const initialStatus = isAdmin
      ? data.status || 'active'
      : data.status === 'draft'
        ? 'draft'
        : 'pending';

    const inserted = await db
      .insert(properties)
      .values({
        referenceCode,
        slug: uniqueSlug,
        title: data.title,
        description: data.description,
        categoryId: data.categoryId,
        locationId: data.locationId,
        agentId: resolvedAgentId,
        ownerUserId: req.appUser!.id,
        listingType: data.listingType,
        status: initialStatus,
        price: String(data.price),
        currency: data.currency,
        area: String(data.area),
        areaUnit: data.areaUnit,
        bedrooms: data.bedrooms,
        bathrooms: data.bathrooms,
        kitchens: data.kitchens,
        floors: data.floors,
        constructionYear: data.constructionYear ?? null,
        furnishingStatus: data.furnishingStatus,
        address: data.address,
        latitude: data.latitude !== '' && data.latitude != null ? String(data.latitude) : null,
        longitude: data.longitude !== '' && data.longitude != null ? String(data.longitude) : null,
        contactName: data.contactName || req.appUser!.fullName,
        contactPhone: data.contactPhone || req.appUser!.phone || '',
        contactEmail: data.contactEmail || req.appUser!.email,
        isFeatured: isAdmin ? Boolean(data.isFeatured) : false,
        isVerified: isAdmin ? Boolean(data.isVerified) : false,
        expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      })
      .returning();

    const prop = inserted[0];

    if (data.images.length > 0) {
      const hasCover = data.images.some((i) => i.isCover);
      await db.insert(propertyImages).values(
        data.images.map((img, idx) => ({
          propertyId: prop.id,
          url: img.url,
          caption: img.caption || '',
          isCover: hasCover ? Boolean(img.isCover) : idx === 0,
          sortOrder: idx,
        })),
      );
    }

    if (data.amenityIds.length > 0) {
      await db
        .insert(propertyAmenities)
        .values(data.amenityIds.map((amenityId) => ({ propertyId: prop.id, amenityId })))
        .onConflictDoNothing();
    }

    if (initialStatus === 'pending') {
      const adminUsers = await db
        .select({ id: users.id })
        .from(users)
        .where(inArray(users.role, ['super_admin', 'admin']));
      for (const adm of adminUsers.slice(0, 5)) {
        await db.insert(notifications).values({
          userId: adm.id,
          title: 'Property Pending Approval',
          message: `${prop.title} (${prop.referenceCode}) was submitted by ${req.appUser!.fullName}.`,
          type: 'approval',
          linkUrl: '/admin',
        });
      }
    }

    await logAuditEvent({
      actorUserId: req.appUser!.id,
      actorEmail: req.appUser!.email,
      action: 'property.create',
      entityType: 'property',
      entityId: prop.id,
      details: { referenceCode: prop.referenceCode, status: prop.status },
      ipAddress: req.ip,
    });

    const [enriched] = await enrichProperties([prop], req.appUser!.id, true);
    res.status(201).json({ property: enriched });
  } catch (error) {
    console.error('Failed to create property:', error);
    res.status(500).json({ error: 'Unable to save property listing.' });
  }
});

propertyRoutes.put('/properties/:id', requireAuth, requireAdminMfa, async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid property identifier.' });
    return;
  }

  const parsed = createPropertySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid property update details.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const existingRows = await db.select().from(properties).where(eq(properties.id, id)).limit(1);
    if (existingRows.length === 0) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    const existing = existingRows[0];
    const isAdmin = ['super_admin', 'admin'].includes(req.appUser!.role);

    let isOwner = existing.ownerUserId === req.appUser!.id;
    if (!isOwner && existing.agentId) {
      const ownAgent = await db
        .select({ id: agents.id })
        .from(agents)
        .where(and(eq(agents.id, existing.agentId), eq(agents.userId, req.appUser!.id)))
        .limit(1);
      if (ownAgent.length > 0) isOwner = true;
    }

    if (!isAdmin && !isOwner) {
      res.status(403).json({ error: 'You are not authorized to modify this listing.' });
      return;
    }

    const d = parsed.data;
    const updatePayload: Record<string, unknown> = { updatedAt: new Date() };
    if (d.title !== undefined) updatePayload['title'] = d.title;
    if (d.description !== undefined) updatePayload['description'] = d.description;
    if (d.categoryId !== undefined) updatePayload['categoryId'] = d.categoryId;
    if (d.locationId !== undefined) updatePayload['locationId'] = d.locationId;
    if (d.listingType !== undefined) updatePayload['listingType'] = d.listingType;
    if (d.price !== undefined) updatePayload['price'] = String(d.price);
    if (d.currency !== undefined) updatePayload['currency'] = d.currency;
    if (d.area !== undefined) updatePayload['area'] = String(d.area);
    if (d.areaUnit !== undefined) updatePayload['areaUnit'] = d.areaUnit;
    if (d.bedrooms !== undefined) updatePayload['bedrooms'] = d.bedrooms;
    if (d.bathrooms !== undefined) updatePayload['bathrooms'] = d.bathrooms;
    if (d.kitchens !== undefined) updatePayload['kitchens'] = d.kitchens;
    if (d.floors !== undefined) updatePayload['floors'] = d.floors;
    if (d.constructionYear !== undefined) updatePayload['constructionYear'] = d.constructionYear;
    if (d.furnishingStatus !== undefined) updatePayload['furnishingStatus'] = d.furnishingStatus;
    if (d.address !== undefined) updatePayload['address'] = d.address;
    if (d.latitude !== undefined)
      updatePayload['latitude'] = d.latitude !== '' && d.latitude != null ? String(d.latitude) : null;
    if (d.longitude !== undefined)
      updatePayload['longitude'] = d.longitude !== '' && d.longitude != null ? String(d.longitude) : null;
    if (d.contactName !== undefined) updatePayload['contactName'] = d.contactName;
    if (d.contactPhone !== undefined) updatePayload['contactPhone'] = d.contactPhone;
    if (d.contactEmail !== undefined) updatePayload['contactEmail'] = d.contactEmail;

    if (isAdmin) {
      if (d.status !== undefined) updatePayload['status'] = d.status;
      if (d.isFeatured !== undefined) updatePayload['isFeatured'] = d.isFeatured;
      if (d.isVerified !== undefined) updatePayload['isVerified'] = d.isVerified;
      if (d.agentId !== undefined) updatePayload['agentId'] = d.agentId;
    } else if (d.status === 'pending' || d.status === 'draft') {
      updatePayload['status'] = d.status;
    }

    const updated = await db
      .update(properties)
      .set(updatePayload)
      .where(eq(properties.id, id))
      .returning();

    if (d.images) {
      await db.delete(propertyImages).where(eq(propertyImages.propertyId, id));
      if (d.images.length > 0) {
        const hasCover = d.images.some((i) => i.isCover);
        await db.insert(propertyImages).values(
          d.images.map((img, idx) => ({
            propertyId: id,
            url: img.url,
            caption: img.caption || '',
            isCover: hasCover ? Boolean(img.isCover) : idx === 0,
            sortOrder: idx,
          })),
        );
      }
    }

    if (d.amenityIds) {
      await db.delete(propertyAmenities).where(eq(propertyAmenities.propertyId, id));
      if (d.amenityIds.length > 0) {
        await db
          .insert(propertyAmenities)
          .values(d.amenityIds.map((amenityId) => ({ propertyId: id, amenityId })))
          .onConflictDoNothing();
      }
    }

    await logAuditEvent({
      actorUserId: req.appUser!.id,
      actorEmail: req.appUser!.email,
      action: 'property.update',
      entityType: 'property',
      entityId: id,
      details: { referenceCode: existing.referenceCode },
      ipAddress: req.ip,
    });

    const [enriched] = await enrichProperties(updated, req.appUser!.id, true);
    res.json({ property: enriched });
  } catch (error) {
    console.error('Failed to update property:', error);
    res.status(500).json({ error: 'Unable to update property.' });
  }
});

propertyRoutes.delete('/properties/:id', requireAuth, requireAdminMfa, async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid property identifier.' });
    return;
  }

  try {
    const existingRows = await db.select().from(properties).where(eq(properties.id, id)).limit(1);
    if (existingRows.length === 0) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    const existing = existingRows[0];
    const isAdmin = ['super_admin', 'admin'].includes(req.appUser!.role);
    let isOwner = existing.ownerUserId === req.appUser!.id;
    if (!isOwner && existing.agentId) {
      const ownAgent = await db
        .select({ id: agents.id })
        .from(agents)
        .where(and(eq(agents.id, existing.agentId), eq(agents.userId, req.appUser!.id)))
        .limit(1);
      if (ownAgent.length > 0) isOwner = true;
    }

    if (!isAdmin && !isOwner) {
      res.status(403).json({ error: 'You are not authorized to delete this listing.' });
      return;
    }

    await db.delete(properties).where(eq(properties.id, id));
    await logAuditEvent({
      actorUserId: req.appUser!.id,
      actorEmail: req.appUser!.email,
      action: 'property.delete',
      entityType: 'property',
      entityId: id,
      details: { referenceCode: existing.referenceCode, title: existing.title },
      ipAddress: req.ip,
    });

    res.json({ deleted: true });
  } catch (error) {
    console.error('Failed to delete property:', error);
    res.status(500).json({ error: 'Unable to delete property.' });
  }
});

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(8).max(1200),
});

propertyRoutes.post('/properties/:id/reviews', requireAuth, async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid property ID.' });
    return;
  }
  const parsed = reviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a rating (1–5) and comment (at least 8 characters).' });
    return;
  }

  try {
    const prop = await db.select().from(properties).where(eq(properties.id, id)).limit(1);
    if (prop.length === 0) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    const inserted = await db
      .insert(reviews)
      .values({
        propertyId: id,
        agentId: prop[0].agentId,
        userId: req.appUser!.id,
        authorName: req.appUser!.fullName,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
        status: 'approved',
      })
      .returning();

    res.status(201).json({ review: inserted[0] });
  } catch (error) {
    console.error('Failed to save review:', error);
    res.status(500).json({ error: 'Unable to submit review.' });
  }
});
