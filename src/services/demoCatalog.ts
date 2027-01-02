import type {
  AmenityItem,
  AgentSummary,
  LocationItem,
  PropertyCategory,
  PropertyImage,
  PropertySummary,
} from '../types/index.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

const propertyPhotos = {
  residence: '/assets/hero/slide-1-residence.webp',
  villa: '/assets/hero/slide-2-villa.webp',
  pool: '/assets/hero/slide-3-pool.webp',
  penthouse: '/assets/hero/slide-4-penthouse.webp',
  exterior: '/assets/hero/slide-5-exterior.webp',
  terrace: '/assets/hero/slide-6-terrace.webp',
} as const;

const categories: PropertyCategory[] = [
  { id: -1, slug: 'apartment', name: 'Apartments', description: 'Curated city and coastal apartments.', iconName: 'Building2', sortOrder: 1, isActive: true },
  { id: -2, slug: 'villa', name: 'Villas', description: 'Distinctive private homes and villas.', iconName: 'House', sortOrder: 2, isActive: true },
  { id: -3, slug: 'penthouse', name: 'Penthouses', description: 'Elevated residences with expansive outlooks.', iconName: 'Building2', sortOrder: 3, isActive: true },
  { id: -4, slug: 'townhouse', name: 'Townhouses', description: 'Character homes in established neighborhoods.', iconName: 'House', sortOrder: 4, isActive: true },
  { id: -5, slug: 'commercial', name: 'Commercial', description: 'Representative commercial spaces.', iconName: 'Building2', sortOrder: 5, isActive: true },
  { id: -6, slug: 'duplex', name: 'Duplexes', description: 'Multi-level homes with room to spread out.', iconName: 'House', sortOrder: 6, isActive: true },
  { id: -7, slug: 'estate', name: 'Country Estates', description: 'Space and privacy beyond the city.', iconName: 'House', sortOrder: 7, isActive: true },
];

const locations: LocationItem[] = [
  { id: -1, slug: 'lisbon-principe-real', country: 'Portugal', stateProvince: 'Lisbon District', city: 'Lisboa', neighborhood: 'Príncipe Real', latitude: '38.7165', longitude: '-9.1490', description: 'A leafy central Lisbon neighborhood known for historic streets and independent boutiques.', imageUrl: propertyPhotos.residence, isPopular: true },
  { id: -2, slug: 'lisbon-parque-das-nacoes', country: 'Portugal', stateProvince: 'Lisbon District', city: 'Lisboa', neighborhood: 'Parque das Nações', latitude: '38.7680', longitude: '-9.0950', description: 'A modern riverside district with contemporary architecture and open promenades.', imageUrl: propertyPhotos.penthouse, isPopular: true },
  { id: -3, slug: 'cascais-centre', country: 'Portugal', stateProvince: 'Lisbon District', city: 'Cascais', neighborhood: 'Cascais Centre', latitude: '38.6979', longitude: '-9.4215', description: 'A coastal setting with a walkable old town and Atlantic outlooks.', imageUrl: propertyPhotos.villa, isPopular: true },
  { id: -4, slug: 'lisbon-chiado', country: 'Portugal', stateProvince: 'Lisbon District', city: 'Lisboa', neighborhood: 'Chiado', latitude: '38.7105', longitude: '-9.1404', description: 'A central cultural quarter with elegant architecture and city conveniences.', imageUrl: propertyPhotos.terrace, isPopular: true },
  { id: -5, slug: 'estoril-monte-estoril', country: 'Portugal', stateProvince: 'Lisbon District', city: 'Estoril', neighborhood: 'Monte Estoril', latitude: '38.7066', longitude: '-9.3977', description: 'A residential coastal enclave between Lisbon and Cascais.', imageUrl: propertyPhotos.pool, isPopular: false },
  { id: -6, slug: 'lisbon-avenida-liberdade', country: 'Portugal', stateProvince: 'Lisbon District', city: 'Lisboa', neighborhood: 'Avenida da Liberdade', latitude: '38.7206', longitude: '-9.1451', description: 'A prestigious central boulevard with grand buildings and convenient transport.', imageUrl: propertyPhotos.terrace, isPopular: false },
  { id: -7, slug: 'comporta-carvalhal', country: 'Portugal', stateProvince: 'Setúbal District', city: 'Comporta', neighborhood: 'Carvalhal', latitude: '38.2940', longitude: '-8.7860', description: 'A quiet coastal area known for pine landscapes and understated architecture.', imageUrl: propertyPhotos.exterior, isPopular: true },
  { id: -8, slug: 'sintra-colares', country: 'Portugal', stateProvince: 'Lisbon District', city: 'Sintra', neighborhood: 'Colares', latitude: '38.8029', longitude: '-9.3817', description: 'A green hillside setting near Sintra’s historic centre and Atlantic coast.', imageUrl: propertyPhotos.villa, isPopular: false },
  { id: -9, slug: 'lisbon-baixa', country: 'Portugal', stateProvince: 'Lisbon District', city: 'Lisboa', neighborhood: 'Baixa', latitude: '38.7139', longitude: '-9.1394', description: 'A historic downtown district with prominent commercial foot traffic.', imageUrl: propertyPhotos.terrace, isPopular: false },
  { id: -10, slug: 'lisbon-santos', country: 'Portugal', stateProvince: 'Lisbon District', city: 'Lisboa', neighborhood: 'Santos', latitude: '38.7078', longitude: '-9.1550', description: 'A creative riverside neighborhood with design-led city spaces.', imageUrl: propertyPhotos.residence, isPopular: false },
  { id: -11, slug: 'carcavelos-centre', country: 'Portugal', stateProvince: 'Lisbon District', city: 'Carcavelos', neighborhood: 'Carcavelos Centre', latitude: '38.6812', longitude: '-9.3340', description: 'A relaxed coastal community with beach access and commuter links.', imageUrl: propertyPhotos.villa, isPopular: false },
  { id: -12, slug: 'lisbon-alfama', country: 'Portugal', stateProvince: 'Lisbon District', city: 'Lisboa', neighborhood: 'Alfama', latitude: '38.7110', longitude: '-9.1290', description: 'A historic hillside quarter with traditional streets and river views.', imageUrl: propertyPhotos.penthouse, isPopular: false },
];

const demoAgents: AgentSummary[] = [
  {
    id: -1,
    slug: 'memona',
    displayName: 'MEMONA',
    designation: 'GESTORA DE OPERACOES',
    experienceYears: 0,
    phone: '+351 920 521 314',
    whatsapp: '+351 920 521 314',
    email: 'chaudharyazharlda@gmail.com',
    city: 'Lisboa',
    bio: 'Operations and client coordination for CHAUDHAR AZHAR UNIPESSOAL LDA.',
    avatarUrl: null,
    isVerified: false,
    isFeatured: true,
    status: 'active',
    ratingAvg: null,
    reviewCount: 0,
    listingCount: 0,
  },
  {
    id: -2,
    slug: 'kainat',
    displayName: 'KAINAT',
    designation: 'ASSISTENTE ADMINISTRATIVA',
    experienceYears: 0,
    phone: '+351 920 521 314',
    whatsapp: '+351 920 521 314',
    email: 'chaudharyazharlda@gmail.com',
    city: 'Lisboa',
    bio: 'Administrative support and client assistance for CHAUDHAR AZHAR UNIPESSOAL LDA.',
    avatarUrl: null,
    isVerified: false,
    isFeatured: true,
    status: 'active',
    ratingAvg: null,
    reviewCount: 0,
    listingCount: 0,
  },
];

interface DemoListingInput {
  id: number;
  referenceCode: string;
  slug: string;
  title: string;
  description: string;
  categorySlug: string;
  locationSlug: string;
  listingType: 'sale' | 'rent' | 'commercial';
  price: number;
  area: number;
  bedrooms: number;
  bathrooms: number;
  kitchens: number;
  floors: number;
  constructionYear: number;
  furnishingStatus: 'furnished' | 'semi_furnished' | 'unfurnished';
  isFeatured: boolean;
  viewsCount: number;
  createdDaysAgo: number;
  photos: readonly string[];
  amenities: readonly string[];
}

function createDemoProperty(input: DemoListingInput): PropertySummary {
  const category = categories.find((item) => item.slug === input.categorySlug);
  const location = locations.find((item) => item.slug === input.locationSlug);
  if (!category || !location) {
    throw new Error(`Invalid demo property reference: ${input.slug}`);
  }

  const images: PropertyImage[] = input.photos.map((url, index) => ({
    id: input.id * 100 - index,
    url,
    caption: `${input.title} — view ${index + 1}`,
    isCover: index === 0,
    sortOrder: index,
  }));
  const amenities: AmenityItem[] = input.amenities.map((name, index) => ({
    id: input.id * 100 - index - 10,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    name,
    groupName: 'Features',
  }));

  return {
    id: input.id,
    referenceCode: input.referenceCode,
    slug: input.slug,
    title: input.title,
    description: input.description,
    categoryId: category.id,
    categoryName: category.name,
    categorySlug: category.slug,
    locationId: location.id,
    locationCity: location.city,
    locationNeighborhood: location.neighborhood,
    locationState: location.stateProvince,
    locationCountry: location.country,
    agentId: null,
    agentName: null,
    agentPhone: null,
    agentWhatsapp: null,
    agentEmail: null,
    agentAvatar: null,
    agentDesignation: null,
    agentVerified: false,
    ownerUserId: null,
    listingType: input.listingType,
    status: 'active',
    price: String(input.price),
    currency: 'EUR',
    area: String(input.area),
    areaUnit: 'm²',
    bedrooms: input.bedrooms,
    bathrooms: input.bathrooms,
    kitchens: input.kitchens,
    floors: input.floors,
    constructionYear: input.constructionYear,
    furnishingStatus: input.furnishingStatus,
    address: `${location.neighborhood}, ${location.city}, Portugal`,
    latitude: location.latitude,
    longitude: location.longitude,
    contactName: null,
    contactPhone: null,
    contactEmail: null,
    isFeatured: input.isFeatured,
    isVerified: false,
    rejectionReason: null,
    viewsCount: input.viewsCount,
    expiresAt: null,
    createdAt: new Date(Date.now() - input.createdDaysAgo * DAY_MS).toISOString(),
    updatedAt: new Date(Date.now() - input.createdDaysAgo * DAY_MS).toISOString(),
    coverImage: images[0]?.url ?? null,
    images,
    amenities,
    isDemo: true,
  };
}

const properties: PropertySummary[] = [
  createDemoProperty({
    id: -1,
    referenceCode: 'DEMO-LIS-001',
    slug: 'restored-principe-real-townhouse',
    title: 'Restored Príncipe Real Townhouse',
    description: 'A thoughtfully restored townhouse with bright reception rooms, refined period details and a private terrace. This fictional showcase home illustrates a central Lisbon residence with generous entertaining space.',
    categorySlug: 'townhouse',
    locationSlug: 'lisbon-principe-real',
    listingType: 'sale',
    price: 1_280_000,
    area: 214,
    bedrooms: 3,
    bathrooms: 3,
    kitchens: 1,
    floors: 3,
    constructionYear: 2021,
    furnishingStatus: 'semi_furnished',
    isFeatured: true,
    viewsCount: 980,
    createdDaysAgo: 1,
    photos: [propertyPhotos.residence, propertyPhotos.exterior, propertyPhotos.terrace],
    amenities: ['Private terrace', 'Restored period details', 'Natural light', 'Storage'],
  }),
  createDemoProperty({
    id: -2,
    referenceCode: 'DEMO-LIS-002',
    slug: 'parque-das-nacoes-riverside-penthouse',
    title: 'Parque das Nações Riverside Penthouse',
    description: 'A contemporary top-floor residence with open-plan living, expansive glazing and a wraparound outlook toward the river. A fictional sample listing for a modern Lisbon penthouse.',
    categorySlug: 'penthouse',
    locationSlug: 'lisbon-parque-das-nacoes',
    listingType: 'sale',
    price: 1_750_000,
    area: 245,
    bedrooms: 4,
    bathrooms: 3,
    kitchens: 1,
    floors: 1,
    constructionYear: 2022,
    furnishingStatus: 'furnished',
    isFeatured: true,
    viewsCount: 1120,
    createdDaysAgo: 2,
    photos: [propertyPhotos.penthouse, propertyPhotos.terrace, propertyPhotos.residence],
    amenities: ['River outlook', 'Private terrace', 'Lift access', 'Climate control'],
  }),
  createDemoProperty({
    id: -3,
    referenceCode: 'DEMO-CAS-003',
    slug: 'cascais-coastal-villa',
    title: 'Cascais Coastal Villa',
    description: 'A spacious coastal-inspired villa with landscaped outdoor areas, generous bedroom suites and a calm palette throughout. This fictional demonstration property is set in the Cascais area.',
    categorySlug: 'villa',
    locationSlug: 'cascais-centre',
    listingType: 'sale',
    price: 2_950_000,
    area: 410,
    bedrooms: 5,
    bathrooms: 5,
    kitchens: 1,
    floors: 2,
    constructionYear: 2020,
    furnishingStatus: 'semi_furnished',
    isFeatured: true,
    viewsCount: 1460,
    createdDaysAgo: 3,
    photos: [propertyPhotos.villa, propertyPhotos.pool, propertyPhotos.exterior],
    amenities: ['Landscaped garden', 'Swimming pool', 'Guest suite', 'Private parking'],
  }),
  createDemoProperty({
    id: -4,
    referenceCode: 'DEMO-LIS-004',
    slug: 'chiado-contemporary-residence',
    title: 'Chiado Contemporary Residence',
    description: 'A light-filled apartment combining contemporary finishes with the character of an established central neighborhood. An illustrative, fictional sample for the Lisbon property showcase.',
    categorySlug: 'apartment',
    locationSlug: 'lisbon-chiado',
    listingType: 'sale',
    price: 895_000,
    area: 136,
    bedrooms: 2,
    bathrooms: 2,
    kitchens: 1,
    floors: 1,
    constructionYear: 2019,
    furnishingStatus: 'furnished',
    isFeatured: true,
    viewsCount: 910,
    createdDaysAgo: 4,
    photos: [propertyPhotos.penthouse, propertyPhotos.terrace, propertyPhotos.exterior],
    amenities: ['Lift access', 'Fitted kitchen', 'Wood flooring', 'Balcony'],
  }),
  createDemoProperty({
    id: -5,
    referenceCode: 'DEMO-EST-005',
    slug: 'monte-estoril-garden-duplex',
    title: 'Monte Estoril Garden Duplex',
    description: 'A two-level coastal home with a private garden, comfortable living areas and a flexible layout for longer stays. This fictional rental example is provided for demonstration only.',
    categorySlug: 'duplex',
    locationSlug: 'estoril-monte-estoril',
    listingType: 'rent',
    price: 4_500,
    area: 210,
    bedrooms: 3,
    bathrooms: 3,
    kitchens: 1,
    floors: 2,
    constructionYear: 2018,
    furnishingStatus: 'furnished',
    isFeatured: false,
    viewsCount: 670,
    createdDaysAgo: 5,
    photos: [propertyPhotos.villa, propertyPhotos.pool, propertyPhotos.residence],
    amenities: ['Private garden', 'Furnished', 'Outdoor dining', 'Parking'],
  }),
  createDemoProperty({
    id: -6,
    referenceCode: 'DEMO-LIS-006',
    slug: 'avenida-liberdade-serviced-apartment',
    title: 'Avenida da Liberdade Serviced Apartment',
    description: 'A polished furnished apartment near Lisbon’s central boulevard, with a practical open-plan kitchen and carefully selected finishes. Fictional sample details are used throughout.',
    categorySlug: 'apartment',
    locationSlug: 'lisbon-avenida-liberdade',
    listingType: 'rent',
    price: 3_250,
    area: 118,
    bedrooms: 2,
    bathrooms: 2,
    kitchens: 1,
    floors: 1,
    constructionYear: 2023,
    furnishingStatus: 'furnished',
    isFeatured: true,
    viewsCount: 830,
    createdDaysAgo: 6,
    photos: [propertyPhotos.terrace, propertyPhotos.penthouse, propertyPhotos.residence],
    amenities: ['Furnished', 'Lift access', 'Concierge-style entry', 'Climate control'],
  }),
  createDemoProperty({
    id: -7,
    referenceCode: 'DEMO-COM-007',
    slug: 'carvalhal-country-estate',
    title: 'Carvalhal Country Estate',
    description: 'A low-profile country retreat with open living spaces, natural materials and a generous outdoor setting. A fictional showcase estate inspired by the relaxed character of the Comporta region.',
    categorySlug: 'estate',
    locationSlug: 'comporta-carvalhal',
    listingType: 'sale',
    price: 2_250_000,
    area: 320,
    bedrooms: 4,
    bathrooms: 4,
    kitchens: 1,
    floors: 1,
    constructionYear: 2021,
    furnishingStatus: 'semi_furnished',
    isFeatured: true,
    viewsCount: 1280,
    createdDaysAgo: 7,
    photos: [propertyPhotos.exterior, propertyPhotos.pool, propertyPhotos.villa],
    amenities: ['Private grounds', 'Swimming pool', 'Outdoor dining', 'Guest suite'],
  }),
  createDemoProperty({
    id: -8,
    referenceCode: 'DEMO-SIN-008',
    slug: 'colares-hillside-villa',
    title: 'Colares Hillside Villa',
    description: 'A hillside home framed by mature greenery, with multiple outdoor terraces and flexible family accommodation. This fictional listing demonstrates a quieter Sintra-area property.',
    categorySlug: 'villa',
    locationSlug: 'sintra-colares',
    listingType: 'sale',
    price: 1_460_000,
    area: 285,
    bedrooms: 4,
    bathrooms: 3,
    kitchens: 1,
    floors: 2,
    constructionYear: 2017,
    furnishingStatus: 'semi_furnished',
    isFeatured: false,
    viewsCount: 720,
    createdDaysAgo: 8,
    photos: [propertyPhotos.villa, propertyPhotos.exterior, propertyPhotos.pool],
    amenities: ['Terraces', 'Mature garden', 'Fireplace', 'Private parking'],
  }),
  createDemoProperty({
    id: -9,
    referenceCode: 'DEMO-LIS-009',
    slug: 'baixa-heritage-commercial-space',
    title: 'Baixa Heritage Commercial Space',
    description: 'A versatile ground-floor commercial setting with generous display frontage and a flexible open plan. This fictional sample illustrates a central Lisbon commercial opportunity.',
    categorySlug: 'commercial',
    locationSlug: 'lisbon-baixa',
    listingType: 'commercial',
    price: 1_050_000,
    area: 280,
    bedrooms: 0,
    bathrooms: 2,
    kitchens: 0,
    floors: 1,
    constructionYear: 2016,
    furnishingStatus: 'unfurnished',
    isFeatured: false,
    viewsCount: 560,
    createdDaysAgo: 9,
    photos: [propertyPhotos.terrace, propertyPhotos.penthouse, propertyPhotos.residence],
    amenities: ['Street frontage', 'Open-plan layout', 'Storage', 'Transit access'],
  }),
  createDemoProperty({
    id: -10,
    referenceCode: 'DEMO-LIS-010',
    slug: 'santos-creative-office-loft',
    title: 'Santos Creative Office Loft',
    description: 'A bright, adaptable workspace with an open layout and contemporary building services. Fictional details make this a demonstration-only commercial listing.',
    categorySlug: 'commercial',
    locationSlug: 'lisbon-santos',
    listingType: 'commercial',
    price: 780_000,
    area: 190,
    bedrooms: 0,
    bathrooms: 1,
    kitchens: 1,
    floors: 1,
    constructionYear: 2020,
    furnishingStatus: 'semi_furnished',
    isFeatured: false,
    viewsCount: 510,
    createdDaysAgo: 10,
    photos: [propertyPhotos.residence, propertyPhotos.exterior, propertyPhotos.terrace],
    amenities: ['Open workspace', 'Meeting room', 'Fitted kitchenette', 'Lift access'],
  }),
  createDemoProperty({
    id: -11,
    referenceCode: 'DEMO-CAR-011',
    slug: 'carcavelos-beachside-apartment',
    title: 'Carcavelos Beachside Apartment',
    description: 'A furnished coastal apartment with a practical family layout and bright living space. Fictional rental details are included only to demonstrate browsing and filtering.',
    categorySlug: 'apartment',
    locationSlug: 'carcavelos-centre',
    listingType: 'rent',
    price: 2_900,
    area: 114,
    bedrooms: 2,
    bathrooms: 2,
    kitchens: 1,
    floors: 1,
    constructionYear: 2019,
    furnishingStatus: 'furnished',
    isFeatured: false,
    viewsCount: 610,
    createdDaysAgo: 11,
    photos: [propertyPhotos.villa, propertyPhotos.penthouse, propertyPhotos.pool],
    amenities: ['Furnished', 'Balcony', 'Beach access nearby', 'Parking'],
  }),
  createDemoProperty({
    id: -12,
    referenceCode: 'DEMO-LIS-012',
    slug: 'alfama-river-view-apartment',
    title: 'Alfama River-View Apartment',
    description: 'A compact city residence with carefully arranged living space and an elevated outlook across the historic quarter. This fictional example completes the sample Lisbon apartment collection.',
    categorySlug: 'apartment',
    locationSlug: 'lisbon-alfama',
    listingType: 'sale',
    price: 585_000,
    area: 92,
    bedrooms: 2,
    bathrooms: 1,
    kitchens: 1,
    floors: 1,
    constructionYear: 2015,
    furnishingStatus: 'furnished',
    isFeatured: false,
    viewsCount: 490,
    createdDaysAgo: 12,
    photos: [propertyPhotos.penthouse, propertyPhotos.terrace, propertyPhotos.residence],
    amenities: ['River outlook', 'Furnished', 'Historic district', 'Transit access'],
  }),
];

export function isDemoModeEnabled(): boolean {
  const configured = process.env['DEMO_MODE'];
  if (configured === 'true') return true;
  if (configured === 'false') return false;
  return process.env['NODE_ENV'] === 'production';
}

function queryText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0].trim();
  return '';
}

function queryNumber(value: unknown): number | null {
  const text = queryText(value);
  if (!text) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

function locationTextMatches(property: PropertySummary, query: string): boolean {
  const needle = query.toLocaleLowerCase();
  const location = `${property.locationNeighborhood || ''} ${property.locationCity || ''}`.toLocaleLowerCase();
  if (location.includes(needle)) return true;
  if (needle.includes('lisbon') || needle.includes('lisboa')) {
    return location.includes('lisboa') || location.includes('lisbon');
  }
  return false;
}

export function getDemoCategories(): PropertyCategory[] {
  return categories.map((category) => ({
    ...category,
    propertyCount: properties.filter((property) => property.categoryId === category.id).length,
  }));
}

export function getDemoLocations(): LocationItem[] {
  return locations.map((location) => ({
    ...location,
    propertyCount: properties.filter((property) => property.locationId === location.id).length,
  }));
}

export function getDemoAgents(featuredOnly = false): AgentSummary[] {
  return demoAgents
    .filter((agent) => !featuredOnly || agent.isFeatured)
    .map((agent) => ({ ...agent }));
}

export function getDemoAgent(idOrSlug: string): AgentSummary | null {
  const numericId = Number(idOrSlug);
  return demoAgents.find(
    (agent) =>
      agent.slug === idOrSlug ||
      (Number.isSafeInteger(numericId) && agent.id === numericId),
  ) ?? null;
}

export function getDemoProperties(query: Record<string, unknown>) {
  const search = queryText(query['q']).toLocaleLowerCase();
  const listingType = queryText(query['listingType']).toLocaleLowerCase();
  const category = queryText(query['category']).toLocaleLowerCase();
  const location = queryText(query['location']);
  const minPrice = queryNumber(query['minPrice']);
  const maxPrice = queryNumber(query['maxPrice']);
  const minArea = queryNumber(query['minArea']);
  const maxArea = queryNumber(query['maxArea']);
  const bedrooms = queryNumber(query['bedrooms']);
  const bathrooms = queryNumber(query['bathrooms']);
  const furnishing = queryText(query['furnishing']);
  const verifiedOnly = queryText(query['verified']) === 'true';
  const featuredOnly = queryText(query['featured']) === 'true';
  const sort = queryText(query['sort']) || 'newest';
  const requestedPage = queryNumber(query['page']);
  const requestedPageSize = queryNumber(query['pageSize']);
  const page = Number.isSafeInteger(requestedPage) && (requestedPage ?? 0) > 0 ? requestedPage! : 1;
  const pageSize =
    Number.isSafeInteger(requestedPageSize) && (requestedPageSize ?? 0) > 0
      ? Math.min(36, requestedPageSize!)
      : 9;

  let filtered = properties.filter((property) => {
    if (listingType && ['sale', 'rent', 'commercial'].includes(listingType) && property.listingType !== listingType) return false;
    if (category && property.categorySlug !== category) return false;
    if (location) {
      const match = locations.find((item) => item.slug === location.toLocaleLowerCase());
      if (match ? property.locationId !== match.id : !locationTextMatches(property, location)) return false;
    }
    if (search) {
      const text = [
        property.title,
        property.description,
        property.referenceCode,
        property.address,
        property.categoryName,
        property.locationCity,
        property.locationNeighborhood,
      ]
        .join(' ')
        .toLocaleLowerCase();
      if (!text.includes(search) && !locationTextMatches(property, search)) return false;
    }

    const price = Number(property.price);
    const area = Number(property.area);
    if (minPrice !== null && minPrice > 0 && price < minPrice) return false;
    if (maxPrice !== null && maxPrice > 0 && price > maxPrice) return false;
    if (minArea !== null && minArea > 0 && area < minArea) return false;
    if (maxArea !== null && maxArea > 0 && area > maxArea) return false;
    if (bedrooms !== null && bedrooms > 0 && property.bedrooms < bedrooms) return false;
    if (bathrooms !== null && bathrooms > 0 && property.bathrooms < bathrooms) return false;
    if (furnishing && ['furnished', 'semi_furnished', 'unfurnished'].includes(furnishing) && property.furnishingStatus !== furnishing) return false;
    if (verifiedOnly && !property.isVerified) return false;
    if (featuredOnly && !property.isFeatured) return false;
    return true;
  });

  if (sort === 'price_asc') {
    filtered = filtered.sort((a, b) => Number(a.price) - Number(b.price));
  } else if (sort === 'price_desc') {
    filtered = filtered.sort((a, b) => Number(b.price) - Number(a.price));
  } else if (sort === 'popular') {
    filtered = filtered.sort((a, b) => b.viewsCount - a.viewsCount);
  } else {
    filtered = filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
  }

  const total = filtered.length;
  return {
    properties: filtered.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    demoMode: true as const,
  };
}

export function getFeaturedDemoProperties(limitValue: unknown) {
  const parsedLimit = queryNumber(limitValue);
  const limit =
    Number.isSafeInteger(parsedLimit) && (parsedLimit ?? 0) > 0
      ? Math.min(12, parsedLimit!)
      : 6;
  return {
    properties: properties
      .filter((property) => property.isFeatured)
      .sort((a, b) => b.viewsCount - a.viewsCount || b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit),
    demoMode: true as const,
  };
}

export function getDemoProperty(idOrSlug: string): PropertySummary | null {
  const numericId = Number(idOrSlug);
  return (
    properties.find(
      (property) =>
        property.slug === idOrSlug ||
        (Number.isSafeInteger(numericId) && property.id === numericId),
    ) ?? null
  );
}

export function getSimilarDemoProperties(property: PropertySummary, limit = 3): PropertySummary[] {
  return properties
    .filter((candidate) => candidate.categoryId === property.categoryId && candidate.id !== property.id)
    .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

export function getDemoPropertySlugs(): Array<{ slug: string; updatedAt: string }> {
  return properties.map(({ slug, updatedAt }) => ({ slug, updatedAt }));
}
