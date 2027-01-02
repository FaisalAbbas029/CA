import { Router, type NextFunction, type Response } from 'express';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  agents,
  amenities,
  blogPosts,
  inquiries,
  locations,
  notifications,
  properties,
  reviews,
  testimonials,
  users,
  websiteSettings,
} from '../db/schema.ts';
import { optionalAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  getDemoAgent,
  getDemoAgents,
  getDemoCategories,
  getDemoLocations,
  getDemoProperty,
  isDemoModeEnabled,
} from '../services/demoCatalog.ts';
import { notifyBusinessOfInquiry } from '../services/inquiryNotifications.ts';
import {
  BUSINESS_EMAIL,
  KAINAT_WHATSAPP_PHONE,
} from '../utils/inquiryMessage.ts';
import { PUBLIC_PROPERTY_CATEGORIES, getPublicPropertyCategory } from '../utils/propertyCategories.ts';
import { enrichProperties, getActivePublicCategoryRows } from './propertyHelpers.ts';

export const publicRoutes = Router();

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

const inquirySchema = z.object({
  propertyId: z.coerce.number().int().nullable().optional(),
  agentId: z.coerce.number().int().nullable().optional(),
  inquiryType: z.enum(['property', 'contact', 'agent']).optional().default('property'),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().max(40).optional().default(''),
  subject: z.string().trim().max(160).optional().default(''),
  message: z.string().trim().min(10).max(2500),
  website: z.string().trim().max(200).optional().default(''),
});

function toApprovedAgentProfile(agent: typeof agents.$inferSelect) {
  const name = agent.displayName.trim().toLocaleUpperCase('en');
  const details = name === 'MEMONA'
    ? { displayName: 'MEMONA', designation: 'GESTORA DE OPERAÇÕES', phone: null, whatsapp: null }
    : name === 'KAINAT'
      ? {
          displayName: 'KAINAT',
          designation: 'ASSISTENTE ADMINISTRATIVA',
          phone: KAINAT_WHATSAPP_PHONE,
          whatsapp: KAINAT_WHATSAPP_PHONE,
        }
      : null;
  if (!details) return null;

  return {
    ...agent,
    ...details,
    experienceYears: 0,
    email: BUSINESS_EMAIL,
    city: null,
    bio: null,
    avatarUrl: null,
    userId: null,
    isFeatured: true,
  };
}

publicRoutes.get('/categories', async (_req, res) => {
  if (isDemoModeEnabled()) {
    res.json({ categories: getDemoCategories(), demoMode: true });
    return;
  }

  try {
    const cats = await getActivePublicCategoryRows();
    const counts = cats.length === 0
      ? []
      : await db
          .select({ categoryId: properties.categoryId, count: sql<number>`count(*)::int` })
          .from(properties)
          .where(
            and(
              inArray(properties.status, ['active', 'approved']),
              inArray(properties.categoryId, cats.map((category) => category.id)),
            ),
          )
          .groupBy(properties.categoryId);

    const countMap = Object.fromEntries(counts.map((c) => [c.categoryId, c.count]));
    const categories = PUBLIC_PROPERTY_CATEGORIES.flatMap((canonical, index) => {
      const matching = cats.filter(
        (category) => getPublicPropertyCategory(category.slug)?.slug === canonical.slug,
      );
      const source = matching.find((category) => category.slug === canonical.slug) ?? matching[0];
      if (!source) return [];
      return [{
        id: source.id,
        slug: canonical.slug,
        name: canonical.name,
        description: canonical.description,
        iconName: canonical.iconName,
        sortOrder: index + 1,
        isActive: true,
        propertyCount: matching.reduce((total, category) => total + (countMap[category.id] ?? 0), 0),
      }];
    });
    res.json({
      categories,
    });
  } catch (error) {
    console.error('Failed to load categories:', error);
    res.status(500).json({ error: 'Unable to load property categories.' });
  }
});

publicRoutes.get('/locations', async (_req, res) => {
  if (isDemoModeEnabled()) {
    res.json({ locations: getDemoLocations(), demoMode: true });
    return;
  }

  try {
    const rows = await db.select().from(locations).orderBy(desc(locations.isPopular), asc(locations.city));
    const categoryRows = await getActivePublicCategoryRows();
    const counts = categoryRows.length === 0
      ? []
      : await db
          .select({ locationId: properties.locationId, count: sql<number>`count(*)::int` })
          .from(properties)
          .where(
            and(
              inArray(properties.status, ['active', 'approved']),
              inArray(properties.categoryId, categoryRows.map((category) => category.id)),
            ),
          )
          .groupBy(properties.locationId);

    const countMap = Object.fromEntries(counts.map((c) => [c.locationId, c.count]));
    res.json({
      locations: rows.map((l) => ({ ...l, propertyCount: countMap[l.id] ?? 0 })),
    });
  } catch (error) {
    console.error('Failed to load locations:', error);
    res.status(500).json({ error: 'Unable to load locations.' });
  }
});

publicRoutes.get('/amenities', async (_req, res) => {
  if (isDemoModeEnabled()) {
    res.json({ amenities: [], demoMode: true });
    return;
  }

  try {
    const rows = await db.select().from(amenities).orderBy(asc(amenities.groupName), asc(amenities.name));
    res.json({ amenities: rows });
  } catch (error) {
    console.error('Failed to load amenities:', error);
    res.status(500).json({ error: 'Unable to load amenities.' });
  }
});

publicRoutes.get('/agents', async (req, res) => {
  if (isDemoModeEnabled()) {
    const featuredOnly = req.query['featured'] === 'true';
    res.json({ agents: getDemoAgents(featuredOnly), demoMode: true });
    return;
  }

  try {
    const featuredOnly = req.query['featured'] === 'true';
    const whereClause = featuredOnly
      ? and(eq(agents.status, 'active'), eq(agents.isFeatured, true))
      : eq(agents.status, 'active');

    const rows = await db
      .select()
      .from(agents)
      .where(whereClause)
      .orderBy(desc(agents.isFeatured), desc(agents.isVerified), asc(agents.displayName));

    const categoryRows = await getActivePublicCategoryRows();
    const counts = categoryRows.length === 0
      ? []
      : await db
          .select({ agentId: properties.agentId, count: sql<number>`count(*)::int` })
          .from(properties)
          .where(
            and(
              inArray(properties.status, ['active', 'approved']),
              inArray(properties.categoryId, categoryRows.map((category) => category.id)),
            ),
          )
          .groupBy(properties.agentId);

    const countMap = Object.fromEntries(
      counts.filter((c) => c.agentId != null).map((c) => [c.agentId!, c.count]),
    );

    const approvedAgents = rows
      .map(toApprovedAgentProfile)
      .filter((agent) => agent !== null)
      .map((agent) => ({ ...agent, listingCount: countMap[agent.id] ?? 0 }));
    res.json({
      agents: featuredOnly ? approvedAgents : approvedAgents.slice(0, 2),
    });
  } catch (error) {
    console.error('Failed to load agents:', error);
    res.status(500).json({ error: 'Unable to load agent directory.' });
  }
});

publicRoutes.get('/agents/:idOrSlug', optionalPublicAuth, async (req: AuthRequest, res) => {
  if (isDemoModeEnabled()) {
    const agent = getDemoAgent(req.params['idOrSlug']);
    if (!agent) {
      res.status(404).json({ error: 'Agent profile not found.' });
      return;
    }
    res.json({ agent, properties: [], reviews: [], demoMode: true });
    return;
  }

  try {
    const param = req.params['idOrSlug'];
    const isNum = /^\d+$/.test(param);
    const agentRows = await db
      .select()
      .from(agents)
      .where(isNum ? eq(agents.id, Number(param)) : eq(agents.slug, param))
      .limit(1);

    if (agentRows.length === 0) {
      res.status(404).json({ error: 'Agent profile not found.' });
      return;
    }

    const agent = toApprovedAgentProfile(agentRows[0]);
    if (!agent) {
      res.status(404).json({ error: 'Agent profile not found.' });
      return;
    }
    const categoryRows = await getActivePublicCategoryRows();
    const listingRows = categoryRows.length === 0
      ? []
      : await db
        .select()
        .from(properties)
        .where(
          and(
            eq(properties.agentId, agent.id),
            inArray(properties.status, ['active', 'approved']),
            inArray(properties.categoryId, categoryRows.map((category) => category.id)),
          ),
        )
        .orderBy(desc(properties.isFeatured), desc(properties.createdAt));
    const reviewRows = await db
        .select()
        .from(reviews)
        .where(and(eq(reviews.agentId, agent.id), eq(reviews.status, 'approved')))
        .orderBy(desc(reviews.createdAt))
        .limit(20);

    const enrichedListings = await enrichProperties(listingRows, req.appUser?.id, false);
    res.json({
      agent: { ...agent, listingCount: enrichedListings.length },
      properties: enrichedListings,
      reviews: reviewRows,
    });
  } catch (error) {
    console.error('Failed to load agent detail:', error);
    res.status(500).json({ error: 'Unable to load agent details.' });
  }
});

publicRoutes.get('/testimonials', async (_req, res) => {
  if (isDemoModeEnabled()) {
    res.json({ testimonials: [], demoMode: true });
    return;
  }

  try {
    const rows = await db
      .select()
      .from(testimonials)
      .where(eq(testimonials.isActive, true))
      .orderBy(asc(testimonials.sortOrder), desc(testimonials.createdAt));
    res.json({ testimonials: rows });
  } catch (error) {
    console.error('Failed to load testimonials:', error);
    res.status(500).json({ error: 'Unable to load testimonials.' });
  }
});

publicRoutes.get('/blog', async (_req, res) => {
  if (isDemoModeEnabled()) {
    res.json({ posts: [], demoMode: true });
    return;
  }

  try {
    const rows = await db
      .select()
      .from(blogPosts)
      .where(eq(blogPosts.status, 'published'))
      .orderBy(desc(blogPosts.publishedAt), desc(blogPosts.createdAt));
    res.json({ posts: rows });
  } catch (error) {
    console.error('Failed to load blog posts:', error);
    res.status(500).json({ error: 'Unable to load articles.' });
  }
});

publicRoutes.get('/blog/:slug', async (req, res) => {
  if (isDemoModeEnabled()) {
    res.status(404).json({ error: 'Article not found.' });
    return;
  }

  try {
    const rows = await db
      .select()
      .from(blogPosts)
      .where(and(eq(blogPosts.slug, req.params['slug']), eq(blogPosts.status, 'published')))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }
    res.json({ post: rows[0] });
  } catch (error) {
    console.error('Failed to load article:', error);
    res.status(500).json({ error: 'Unable to load article.' });
  }
});

publicRoutes.get('/settings/public', async (_req, res) => {
  if (isDemoModeEnabled()) {
    res.json({ settings: {}, demoMode: true });
    return;
  }

  try {
    const rows = await db
      .select()
      .from(websiteSettings)
      .where(inArray(websiteSettings.key, ['brand', 'hero', 'about', 'seo']));

    const map: Record<string, unknown> = {};
    for (const row of rows) {
      map[row.key] = row.value;
    }
    res.json({ settings: map });
  } catch (error) {
    console.error('Failed to load website settings:', error);
    res.status(500).json({ error: 'Unable to load site configuration.' });
  }
});

const handleInquirySubmit = async (req: AuthRequest, res: import('express').Response) => {
  const parsed = inquirySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please check your inquiry details and try again.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
    return;
  }
  if (parsed.data.website) {
    res.status(400).json({ error: 'Spam submission rejected.' });
    return;
  }

  try {
    const data = parsed.data;
    if (isDemoModeEnabled()) {
      const property = data.propertyId == null ? null : getDemoProperty(String(data.propertyId));
      if (data.propertyId != null && !property) {
        res.status(404).json({ error: 'Referenced property was not found.' });
        return;
      }

      const resolvedAgentId = data.agentId ?? property?.agentId ?? null;
      const advisor = resolvedAgentId == null ? null : getDemoAgent(String(resolvedAgentId));
      if (resolvedAgentId != null && !advisor) {
        res.status(404).json({ error: 'Referenced advisor was not found.' });
        return;
      }

      const subject = data.subject || (property
        ? `Inquiry for ${property.title} (${property.referenceCode})`
        : 'General Contact');
      const delivery = await notifyBusinessOfInquiry({
        inquiryType: data.inquiryType,
        name: data.name,
        email: data.email,
        phone: data.phone,
        subject,
        message: data.message,
        advisorName: advisor?.displayName ?? null,
        propertyTitle: property?.title ?? null,
        propertyReference: property?.referenceCode ?? null,
        submittedAt: new Date(),
      });
      if (!delivery.emailSent) {
        console.error('Business inquiry email notification failed:', delivery.emailFailureReason);
        res.status(503).json({
          error: 'Unable to deliver your inquiry email. Please use WhatsApp to contact our team.',
          notifications: {
            email: 'failed',
            whatsapp: delivery.whatsappStatus,
            whatsappFallbackUrl: delivery.whatsappFallbackUrl,
          },
        });
        return;
      }

      res.status(201).json({
        message: 'Your inquiry has been delivered to our team.',
        notifications: {
          email: 'sent',
          whatsapp: delivery.whatsappStatus,
          whatsappFallbackUrl: delivery.whatsappFallbackUrl,
        },
      });
      return;
    }

    if (
      (data.propertyId != null && data.propertyId <= 0) ||
      (data.agentId != null && data.agentId <= 0)
    ) {
      res.status(400).json({ error: 'Invalid property or advisor reference.' });
      return;
    }
    let resolvedAgentId = data.agentId ?? null;
    let notifyEmail: string | null = null;
    let subject = data.subject;
    let propertyTitle: string | null = null;
    let propertyReference: string | null = null;
    let advisorName: string | null = null;

    if (data.propertyId) {
      const prop = await db
        .select({
          id: properties.id,
          title: properties.title,
          referenceCode: properties.referenceCode,
          agentId: properties.agentId,
          contactEmail: properties.contactEmail,
        })
        .from(properties)
        .where(eq(properties.id, data.propertyId))
        .limit(1);
      if (prop.length === 0) {
        res.status(404).json({ error: 'Referenced property was not found.' });
        return;
      }
      propertyTitle = prop[0].title;
      propertyReference = prop[0].referenceCode;
      if (!resolvedAgentId) resolvedAgentId = prop[0].agentId;
      notifyEmail = prop[0].contactEmail || null;
      if (!subject) subject = `Inquiry for ${prop[0].title} (${prop[0].referenceCode})`;
    }

    if (resolvedAgentId) {
      const ag = await db
        .select({
          id: agents.id,
          email: agents.email,
          userId: agents.userId,
          displayName: agents.displayName,
        })
        .from(agents)
        .where(eq(agents.id, resolvedAgentId))
        .limit(1);
      if (ag.length === 0) {
        if (data.agentId) {
          res.status(404).json({ error: 'Referenced advisor was not found.' });
          return;
        }
        resolvedAgentId = null;
      } else {
        advisorName = ag[0].displayName;
        notifyEmail = ag[0].email;
        if (ag[0].userId) {
          await db.insert(notifications).values({
            userId: ag[0].userId,
            title: 'New Property Inquiry',
            message: `${data.name} sent an inquiry: "${subject || 'General Inquiry'}"`,
            type: 'inquiry',
            linkUrl: '/agent',
          });
        }
      }
    }

    const inserted = await db
      .insert(inquiries)
      .values({
        propertyId: data.propertyId ?? null,
        agentId: resolvedAgentId,
        userId: req.appUser?.id ?? null,
        inquiryType: data.inquiryType,
        name: data.name,
        email: data.email,
        phone: data.phone,
        subject: subject || 'General Contact',
        message: data.message,
        status: 'new',
      })
      .returning();

    // Notify admins in-app
    const adminUsers = await db
      .select({ id: users.id })
      .from(users)
      .where(inArray(users.role, ['super_admin', 'admin']));
    for (const adm of adminUsers.slice(0, 5)) {
      await db.insert(notifications).values({
        userId: adm.id,
        title: data.inquiryType === 'contact' ? 'New Contact Message' : 'New Marketplace Inquiry',
        message: `${data.name} (${data.email}): ${subject || 'General Inquiry'}`,
        type: 'inquiry',
        linkUrl: '/admin',
      });
    }

    const submittedAt = inserted[0].createdAt;
    const delivery = await notifyBusinessOfInquiry({
      inquiryType: data.inquiryType,
      name: data.name,
      email: data.email,
      phone: data.phone,
      subject: subject || 'General Contact',
      message: data.message,
      advisorName,
      propertyTitle,
      propertyReference,
      submittedAt,
      additionalRecipient: notifyEmail,
    });
    if (!delivery.emailSent) {
      console.error('Business inquiry email notification failed:', delivery.emailFailureReason);
      res.status(503).json({
        error: 'Your inquiry was saved, but email delivery to our team failed. Please contact us directly or try again later.',
        inquiryId: inserted[0].id,
        notifications: {
          email: 'failed',
          whatsapp: delivery.whatsappStatus,
          whatsappFallbackUrl: delivery.whatsappFallbackUrl,
        },
      });
      return;
    }

    res.status(201).json({
      inquiry: inserted[0],
      message: 'Your inquiry has been delivered to our team.',
      notifications: {
        email: 'sent',
        additionalEmail: delivery.additionalEmailSent === null
          ? 'not_applicable'
          : delivery.additionalEmailSent
            ? 'sent'
            : 'failed',
        whatsapp: delivery.whatsappStatus,
        whatsappFallbackUrl: delivery.whatsappFallbackUrl,
      },
    });
  } catch (error) {
    console.error('Failed to submit inquiry:', error);
    res.status(500).json({ error: 'Unable to save your inquiry. Please try again.' });
  }
};

publicRoutes.post('/inquiries', optionalAuth, handleInquirySubmit);
publicRoutes.post('/contact', optionalAuth, async (req: AuthRequest, res) => {
  req.body = { ...req.body, inquiryType: 'contact' };
  await handleInquirySubmit(req, res);
});
