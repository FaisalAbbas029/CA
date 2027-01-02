export const PUBLIC_PROPERTY_CATEGORIES = [
  {
    slug: 'villa',
    name: 'Villa',
    description: 'Distinctive private homes and villas.',
    iconName: 'House',
    aliases: [
      'villas',
      'villa',
      'houses',
      'house',
      'townhouses',
      'townhouse',
      'penthouses',
      'penthouse',
      'duplexes',
      'duplex',
      'estates',
      'estate',
    ],
  },
  {
    slug: 'apartment',
    name: 'Apartment',
    description: 'Curated city and coastal apartments.',
    iconName: 'Building2',
    aliases: ['apartments', 'apartment', 'flats', 'flat'],
  },
  {
    slug: 'commercial-property',
    name: 'Commercial Property',
    description: 'Business, retail, and office spaces.',
    iconName: 'Landmark',
    aliases: [
      'commercial-properties',
      'commercial-property',
      'commercial',
      'offices',
      'office',
      'shops',
      'shop',
      'industrial-properties',
      'industrial-property',
      'industrial',
    ],
  },
] as const;

export type PublicPropertyCategorySlug =
  (typeof PUBLIC_PROPERTY_CATEGORIES)[number]['slug'];

export function getPublicPropertyCategory(slug: string) {
  const normalized = slug.trim().toLocaleLowerCase().replace(/[\s_]+/g, '-');
  return PUBLIC_PROPERTY_CATEGORIES.find(
    (category) =>
      category.slug === normalized ||
      category.aliases.some((alias) => alias === normalized),
  ) ?? null;
}

export function getPublicPropertyCategoryAliases(
  slug: PublicPropertyCategorySlug,
): readonly string[] {
  return PUBLIC_PROPERTY_CATEGORIES.find((category) => category.slug === slug)?.aliases ?? [];
}
