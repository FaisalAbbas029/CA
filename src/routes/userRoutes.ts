import { Router } from 'express';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  agents,
  favorites,
  inquiries,
  notifications,
  properties,
  propertyComparisons,
  recentlyViewed,
  savedSearches,
  users,
} from '../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { parsePositiveIntId } from '../utils/propertyMath.ts';
import { enrichProperties } from './propertyHelpers.ts';

export const userRoutes = Router();

userRoutes.get('/auth/me', requireAuth, async (req: AuthRequest, res) => {
  res.json({ user: req.appUser });
});

userRoutes.put('/auth/profile', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    fullName: z.string().trim().min(2).max(120),
    phone: z.string().trim().max(40).optional().default(''),
    bio: z.string().trim().max(1000).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid name and contact details.' });
    return;
  }

  try {
    const updated = await db
      .update(users)
      .set({
        fullName: parsed.data.fullName,
        phone: parsed.data.phone,
        bio: parsed.data.bio,
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.appUser!.id))
      .returning();

    const row = updated[0];
    res.json({
      user: {
        id: row.id,
        uid: row.uid,
        email: row.email,
        fullName: row.fullName,
        phone: row.phone,
        avatarUrl: row.avatarUrl,
        role: row.role,
        status: row.status,
        bio: row.bio,
      },
    });
  } catch (error) {
    console.error('Profile update failed:', error);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

userRoutes.get('/dashboard/overview', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.appUser!.id;
    const [favCount, inqCount, alertCount, rvCount, unreadNotifs] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(favorites).where(eq(favorites.userId, userId)),
      db.select({ count: sql<number>`count(*)::int` }).from(inquiries).where(eq(inquiries.userId, userId)),
      db.select({ count: sql<number>`count(*)::int` }).from(savedSearches).where(eq(savedSearches.userId, userId)),
      db.select({ count: sql<number>`count(*)::int` }).from(recentlyViewed).where(eq(recentlyViewed.userId, userId)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(notifications)
        .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false))),
    ]);

    res.json({
      metrics: {
        favorites: favCount[0]?.count ?? 0,
        inquiries: inqCount[0]?.count ?? 0,
        alerts: alertCount[0]?.count ?? 0,
        recentlyViewed: rvCount[0]?.count ?? 0,
        unreadNotifications: unreadNotifs[0]?.count ?? 0,
      },
    });
  } catch (error) {
    console.error('Dashboard overview failed:', error);
    res.status(500).json({ error: 'Unable to load dashboard summary.' });
  }
});

// Favorites
userRoutes.get('/favorites', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({ propertyId: favorites.propertyId })
      .from(favorites)
      .where(eq(favorites.userId, req.appUser!.id))
      .orderBy(desc(favorites.createdAt));

    if (rows.length === 0) {
      res.json({ properties: [] });
      return;
    }
    const propIds = rows.map((r) => r.propertyId);
    const propRows = await db.select().from(properties).where(inArray(properties.id, propIds));
    const enriched = await enrichProperties(propRows, req.appUser!.id, false);
    const orderMap = Object.fromEntries(propIds.map((id, i) => [id, i]));
    enriched.sort((a, b) => (orderMap[a.id] ?? 0) - (orderMap[b.id] ?? 0));
    res.json({ properties: enriched });
  } catch (error) {
    console.error('Failed to fetch favorites:', error);
    res.status(500).json({ error: 'Unable to load favorites.' });
  }
});

userRoutes.post('/favorites/:propertyId', requireAuth, async (req: AuthRequest, res) => {
  const propertyId = parsePositiveIntId(req.params['propertyId']);
  if (!propertyId) {
    res.status(400).json({ error: 'Invalid property ID.' });
    return;
  }
  try {
    const exists = await db
      .select({ id: properties.id })
      .from(properties)
      .where(eq(properties.id, propertyId))
      .limit(1);
    if (exists.length === 0) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    await db
      .insert(favorites)
      .values({ userId: req.appUser!.id, propertyId })
      .onConflictDoNothing();
    res.status(201).json({ favorited: true });
  } catch (error) {
    console.error('Failed to add favorite:', error);
    res.status(500).json({ error: 'Unable to save favorite.' });
  }
});

userRoutes.delete('/favorites/:propertyId', requireAuth, async (req: AuthRequest, res) => {
  const propertyId = parsePositiveIntId(req.params['propertyId']);
  if (!propertyId) {
    res.status(400).json({ error: 'Invalid property ID.' });
    return;
  }
  try {
    await db
      .delete(favorites)
      .where(and(eq(favorites.userId, req.appUser!.id), eq(favorites.propertyId, propertyId)));
    res.json({ favorited: false });
  } catch (error) {
    console.error('Failed to remove favorite:', error);
    res.status(500).json({ error: 'Unable to remove favorite.' });
  }
});

// Compare
userRoutes.get('/compare', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({ propertyId: propertyComparisons.propertyId })
      .from(propertyComparisons)
      .where(eq(propertyComparisons.userId, req.appUser!.id))
      .orderBy(desc(propertyComparisons.createdAt))
      .limit(4);

    if (rows.length === 0) {
      res.json({ properties: [] });
      return;
    }
    const propRows = await db
      .select()
      .from(properties)
      .where(inArray(properties.id, rows.map((r) => r.propertyId)));
    const enriched = await enrichProperties(propRows, req.appUser!.id, true);
    res.json({ properties: enriched });
  } catch (error) {
    console.error('Failed to load comparison list:', error);
    res.status(500).json({ error: 'Unable to load comparison list.' });
  }
});

userRoutes.post('/compare/:propertyId', requireAuth, async (req: AuthRequest, res) => {
  const propertyId = parsePositiveIntId(req.params['propertyId']);
  if (!propertyId) {
    res.status(400).json({ error: 'Invalid property ID.' });
    return;
  }
  try {
    const exists = await db
      .select({ id: properties.id })
      .from(properties)
      .where(eq(properties.id, propertyId))
      .limit(1);
    if (exists.length === 0) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    const existing = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(propertyComparisons)
      .where(eq(propertyComparisons.userId, req.appUser!.id));
    if ((existing[0]?.count ?? 0) >= 4) {
      res.status(400).json({ error: 'You can compare up to 4 properties at a time.' });
      return;
    }
    await db
      .insert(propertyComparisons)
      .values({ userId: req.appUser!.id, propertyId })
      .onConflictDoNothing();
    res.status(201).json({ compared: true });
  } catch (error) {
    console.error('Failed to add comparison:', error);
    res.status(500).json({ error: 'Unable to add property to comparison.' });
  }
});

userRoutes.delete('/compare/:propertyId', requireAuth, async (req: AuthRequest, res) => {
  const propertyId = parsePositiveIntId(req.params['propertyId']);
  if (!propertyId) {
    res.status(400).json({ error: 'Invalid property ID.' });
    return;
  }
  try {
    await db
      .delete(propertyComparisons)
      .where(
        and(eq(propertyComparisons.userId, req.appUser!.id), eq(propertyComparisons.propertyId, propertyId)),
      );
    res.json({ compared: false });
  } catch (error) {
    console.error('Failed to remove comparison:', error);
    res.status(500).json({ error: 'Unable to remove comparison item.' });
  }
});

// Recently viewed
userRoutes.get('/recently-viewed', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({ propertyId: recentlyViewed.propertyId })
      .from(recentlyViewed)
      .where(eq(recentlyViewed.userId, req.appUser!.id))
      .orderBy(desc(recentlyViewed.viewedAt))
      .limit(12);

    if (rows.length === 0) {
      res.json({ properties: [] });
      return;
    }
    const propIds = rows.map((r) => r.propertyId);
    const propRows = await db.select().from(properties).where(inArray(properties.id, propIds));
    const enriched = await enrichProperties(propRows, req.appUser!.id, false);
    const orderMap = Object.fromEntries(propIds.map((id, i) => [id, i]));
    enriched.sort((a, b) => (orderMap[a.id] ?? 0) - (orderMap[b.id] ?? 0));
    res.json({ properties: enriched });
  } catch (error) {
    console.error('Failed to load recently viewed:', error);
    res.status(500).json({ error: 'Unable to load recently viewed properties.' });
  }
});

// Customer Inquiries
userRoutes.get('/inquiries', requireAuth, async (req: AuthRequest, res) => {
  try {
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
        respondedAt: inquiries.respondedAt,
        createdAt: inquiries.createdAt,
      })
      .from(inquiries)
      .leftJoin(properties, eq(inquiries.propertyId, properties.id))
      .leftJoin(agents, eq(inquiries.agentId, agents.id))
      .where(eq(inquiries.userId, req.appUser!.id))
      .orderBy(desc(inquiries.createdAt));

    res.json({ inquiries: rows });
  } catch (error) {
    console.error('Failed to load inquiries:', error);
    res.status(500).json({ error: 'Unable to load inquiry history.' });
  }
});

// Saved Searches / Alerts
userRoutes.get('/alerts', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(savedSearches)
      .where(eq(savedSearches.userId, req.appUser!.id))
      .orderBy(desc(savedSearches.createdAt));
    res.json({ alerts: rows });
  } catch (error) {
    console.error('Failed to fetch alerts:', error);
    res.status(500).json({ error: 'Unable to load property alerts.' });
  }
});

userRoutes.post('/alerts', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(120),
    criteria: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
    emailAlerts: z.boolean().optional().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid alert name and filter criteria.' });
    return;
  }
  try {
    const inserted = await db
      .insert(savedSearches)
      .values({
        userId: req.appUser!.id,
        name: parsed.data.name,
        criteria: parsed.data.criteria,
        emailAlerts: parsed.data.emailAlerts,
      })
      .returning();
    res.status(201).json({ alert: inserted[0] });
  } catch (error) {
    console.error('Failed to create alert:', error);
    res.status(500).json({ error: 'Unable to save property alert.' });
  }
});

userRoutes.delete('/alerts/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid alert ID.' });
    return;
  }
  try {
    await db
      .delete(savedSearches)
      .where(and(eq(savedSearches.id, id), eq(savedSearches.userId, req.appUser!.id)));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Failed to delete alert:', error);
    res.status(500).json({ error: 'Unable to remove alert.' });
  }
});

// Notifications
userRoutes.get('/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.appUser!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(40);
    res.json({ notifications: rows });
  } catch (error) {
    console.error('Failed to fetch notifications:', error);
    res.status(500).json({ error: 'Unable to load notifications.' });
  }
});

userRoutes.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  const id = parsePositiveIntId(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid notification ID.' });
    return;
  }
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, req.appUser!.id)));
    res.json({ read: true });
  } catch (error) {
    console.error('Failed to mark notification read:', error);
    res.status(500).json({ error: 'Unable to update notification.' });
  }
});

userRoutes.post('/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, req.appUser!.id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Failed to mark all notifications read:', error);
    res.status(500).json({ error: 'Unable to update notifications.' });
  }
});
