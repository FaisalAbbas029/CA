import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  agents,
  amenities,
  favorites,
  locations,
  properties,
  propertyAmenities,
  propertyCategories,
  propertyComparisons,
  propertyImages,
} from '../db/schema.ts';
import { isSafeHttpUrl } from '../utils/propertyMath.ts';
import { getPublicPropertyCategory } from '../utils/propertyCategories.ts';

export const propertyImageSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1)
    .max(2000)
    .refine((v) => isSafeHttpUrl(v), 'Image URL must be a valid http(s) or relative path.'),
  caption: z.string().trim().max(240).optional().default(''),
  isCover: z.boolean().optional().default(false),
  sortOrder: z.number().int().min(0).max(100).optional().default(0),
});

export const createPropertySchema = z.object({
  title: z.string().trim().min(4).max(160),
  description: z.string().trim().min(20).max(5000),
  categoryId: z.coerce.number().int().positive(),
  locationId: z.coerce.number().int().positive(),
  agentId: z.coerce.number().int().positive().nullable().optional(),
  listingType: z.enum(['sale', 'rent', 'commercial']),
  status: z
    .enum(['draft', 'pending', 'approved', 'rejected', 'active', 'sold', 'rented', 'expired', 'archived'])
    .optional(),
  price: z.coerce.number().positive().max(1_000_000_000),
  currency: z.string().trim().min(3).max(6).optional().default('USD'),
  area: z.coerce.number().positive().max(100_000_000),
  areaUnit: z.string().trim().min(1).max(24).optional().default('sq ft'),
  bedrooms: z.coerce.number().int().min(0).max(50).optional().default(0),
  bathrooms: z.coerce.number().int().min(0).max(50).optional().default(0),
  kitchens: z.coerce.number().int().min(0).max(20).optional().default(0),
  floors: z.coerce.number().int().min(1).max(200).optional().default(1),
  constructionYear: z.coerce.number().int().min(1800).max(2035).nullable().optional(),
  furnishingStatus: z.enum(['furnished', 'semi_furnished', 'unfurnished']).optional().default('unfurnished'),
  address: z.string().trim().min(5).max(320),
  latitude: z.union([z.coerce.number().min(-90).max(90), z.literal(''), z.null()]).optional(),
  longitude: z.union([z.coerce.number().min(-180).max(180), z.literal(''), z.null()]).optional(),
  contactName: z.string().trim().max(120).optional().default(''),
  contactPhone: z.string().trim().max(40).optional().default(''),
  contactEmail: z.string().trim().email().or(z.literal('')).optional().default(''),
  isFeatured: z.boolean().optional(),
  isVerified: z.boolean().optional(),
  amenityIds: z.array(z.coerce.number().int().positive()).max(40).optional().default([]),
  images: z.array(propertyImageSchema).max(20).optional().default([]),
});

export async function getActivePublicCategoryRows() {
  const rows = await db
    .select()
    .from(propertyCategories)
    .where(eq(propertyCategories.isActive, true));
  return rows.filter((category) => getPublicPropertyCategory(category.slug) !== null);
}

export async function enrichProperties(
  rawProps: Array<typeof properties.$inferSelect>,
  currentUserId?: number | null,
  includeDetails = false,
) {
  if (rawProps.length === 0) return [];
  const propIds = rawProps.map((p) => p.id);
  const catIds = [...new Set(rawProps.map((p) => p.categoryId))];
  const locIds = [...new Set(rawProps.map((p) => p.locationId))];
  const agentIds = [...new Set(rawProps.map((p) => p.agentId).filter((id): id is number => id != null))];

  const [catRows, locRows, agentRows, imgRows, favCountRows, userFavRows, userCompareRows] =
    await Promise.all([
      db.select().from(propertyCategories).where(inArray(propertyCategories.id, catIds)),
      db.select().from(locations).where(inArray(locations.id, locIds)),
      agentIds.length ? db.select().from(agents).where(inArray(agents.id, agentIds)) : Promise.resolve([]),
      db
        .select()
        .from(propertyImages)
        .where(inArray(propertyImages.propertyId, propIds))
        .orderBy(desc(propertyImages.isCover), asc(propertyImages.sortOrder), asc(propertyImages.id)),
      db
        .select({ propertyId: favorites.propertyId, count: sql<number>`count(*)::int` })
        .from(favorites)
        .where(inArray(favorites.propertyId, propIds))
        .groupBy(favorites.propertyId),
      currentUserId
        ? db
            .select({ propertyId: favorites.propertyId })
            .from(favorites)
            .where(and(eq(favorites.userId, currentUserId), inArray(favorites.propertyId, propIds)))
        : Promise.resolve([]),
      currentUserId
        ? db
            .select({ propertyId: propertyComparisons.propertyId })
            .from(propertyComparisons)
            .where(
              and(
                eq(propertyComparisons.userId, currentUserId),
                inArray(propertyComparisons.propertyId, propIds),
              ),
            )
        : Promise.resolve([]),
    ]);

  let propAmenityMap: Record<number, Array<{ id: number; slug: string; name: string; groupName: string }>> = {};
  if (includeDetails) {
    const paRows = await db
      .select({
        propertyId: propertyAmenities.propertyId,
        id: amenities.id,
        slug: amenities.slug,
        name: amenities.name,
        groupName: amenities.groupName,
      })
      .from(propertyAmenities)
      .innerJoin(amenities, eq(propertyAmenities.amenityId, amenities.id))
      .where(inArray(propertyAmenities.propertyId, propIds));

    for (const row of paRows) {
      if (!propAmenityMap[row.propertyId]) propAmenityMap[row.propertyId] = [];
      propAmenityMap[row.propertyId].push({
        id: row.id,
        slug: row.slug,
        name: row.name,
        groupName: row.groupName,
      });
    }
  }

  const catMap = Object.fromEntries(catRows.map((c) => [c.id, c]));
  const locMap = Object.fromEntries(locRows.map((l) => [l.id, l]));
  const agentMap = Object.fromEntries(agentRows.map((a) => [a.id, a]));
  const favCountMap = Object.fromEntries(favCountRows.map((f) => [f.propertyId, f.count]));
  const userFavSet = new Set(userFavRows.map((f) => f.propertyId));
  const userCompSet = new Set(userCompareRows.map((c) => c.propertyId));

  const imagesByProp: Record<number, typeof imgRows> = {};
  for (const img of imgRows) {
    if (!imagesByProp[img.propertyId]) imagesByProp[img.propertyId] = [];
    imagesByProp[img.propertyId].push(img);
  }

  return rawProps.map((p) => {
    const cat = catMap[p.categoryId];
    const loc = locMap[p.locationId];
    const ag = p.agentId ? agentMap[p.agentId] : null;
    const imgs = imagesByProp[p.id] ?? [];
    const cover = imgs.find((i) => i.isCover) ?? imgs[0] ?? null;

    return {
      ...p,
      categoryName: getPublicPropertyCategory(cat?.slug ?? '')?.name ?? cat?.name ?? 'Property',
      categorySlug: getPublicPropertyCategory(cat?.slug ?? '')?.slug ?? cat?.slug ?? '',
      locationCity: loc?.city ?? '',
      locationNeighborhood: loc?.neighborhood ?? '',
      locationState: loc?.stateProvince ?? '',
      locationCountry: loc?.country ?? '',
      agentName: ag?.displayName ?? p.contactName ?? null,
      agentPhone: ag?.phone ?? p.contactPhone ?? null,
      agentWhatsapp: ag?.whatsapp ?? ag?.phone ?? p.contactPhone ?? null,
      agentEmail: ag?.email ?? p.contactEmail ?? null,
      agentAvatar: ag?.avatarUrl ?? null,
      agentDesignation: ag?.designation ?? 'Property Advisor',
      agentVerified: ag?.isVerified ?? false,
      coverImage: cover?.url ?? null,
      images: includeDetails ? imgs : imgs.slice(0, 3),
      amenities: includeDetails ? (propAmenityMap[p.id] ?? []) : undefined,
      isFavorited: userFavSet.has(p.id),
      isCompared: userCompSet.has(p.id),
      favoritesCount: favCountMap[p.id] ?? 0,
    };
  });
}

export async function generateUniqueReferenceCode(): Promise<string> {
  const countRes = await db.select({ count: sql<number>`count(*)::int` }).from(properties);
  const base = 1001 + (countRes[0]?.count ?? 0);
  const suffix = Math.floor(Math.random() * 90 + 10);
  return `CA-${base}-${suffix}`;
}
