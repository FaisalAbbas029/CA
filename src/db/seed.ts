import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  agents,
  amenities,
  blogPosts,
  inquiries,
  locations,
  permissions,
  properties,
  propertyAmenities,
  propertyCategories,
  propertyImages,
  reviews,
  rolePermissions,
  roles,
  testimonials,
  websiteSettings,
} from './schema.ts';

const IMG_HERO = '/src/assets/images/hero_modern_residence_1798449069875.jpg';
const IMG_VILLA = '/src/assets/images/prop_coastal_villa_1798449069755.jpg';
const IMG_PENTHOUSE = '/src/assets/images/prop_urban_penthouse_1798449068342.jpg';
const IMG_HOUSE = '/src/assets/images/prop_suburban_home_1798449069381.jpg';
const IMG_OFFICE = '/src/assets/images/prop_commercial_office_1798449069266.jpg';
const IMG_AGENT_LEAD = '/src/assets/images/agent_portrait_lead_1798449069383.jpg';

export async function runSeedIfEmpty(): Promise<{ seeded: boolean }> {
  try {
    const existingCats = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(propertyCategories);

    if ((existingCats[0]?.count ?? 0) > 0) {
      return { seeded: false };
    }

    // 1. Roles & Permissions
    const roleRows = await db
      .insert(roles)
      .values([
        { name: 'super_admin', label: 'Super Admin', description: 'Full platform governance and role permissions.' },
        { name: 'admin', label: 'Admin', description: 'Manage listings, agents, customers, inquiries, and site content.' },
        { name: 'agent', label: 'Agent', description: 'Manage own property listings, inquiries, and advisor profile.' },
        { name: 'customer', label: 'Customer', description: 'Save favorites, compare listings, alerts, and send inquiries.' },
      ])
      .onConflictDoNothing()
      .returning();

    const permRows = await db
      .insert(permissions)
      .values([
        { key: 'properties.manage', label: 'Manage All Properties', category: 'Properties' },
        { key: 'properties.approve', label: 'Approve & Reject Listings', category: 'Properties' },
        { key: 'users.manage', label: 'Manage Users & Roles', category: 'Users' },
        { key: 'agents.manage', label: 'Verify & Manage Agents', category: 'Agents' },
        { key: 'inquiries.manage', label: 'Assign & Resolve Inquiries', category: 'Inquiries' },
        { key: 'content.manage', label: 'Edit Website Content & Blog', category: 'Content' },
        { key: 'audit.view', label: 'View Audit Logs', category: 'Security' },
      ])
      .onConflictDoNothing()
      .returning();

    const allRoles = roleRows.length ? roleRows : await db.select().from(roles);
    const allPerms = permRows.length ? permRows : await db.select().from(permissions);
    const superAdminRole = allRoles.find((r) => r.name === 'super_admin');
    const adminRole = allRoles.find((r) => r.name === 'admin');

    if (superAdminRole) {
      for (const perm of allPerms) {
        await db
          .insert(rolePermissions)
          .values({ roleId: superAdminRole.id, permissionId: perm.id })
          .onConflictDoNothing();
      }
    }
    if (adminRole) {
      for (const perm of allPerms.filter((p) => p.key !== 'users.manage')) {
        await db
          .insert(rolePermissions)
          .values({ roleId: adminRole.id, permissionId: perm.id })
          .onConflictDoNothing();
      }
    }

    // 2. Property Categories
    const categorySeed = [
      { slug: 'houses', name: 'Houses', description: 'Detached family residences and architectural homes.', iconName: 'Home', sortOrder: 1 },
      { slug: 'apartments', name: 'Apartments', description: 'City residences, lofts, and skyline penthouses.', iconName: 'Building2', sortOrder: 2 },
      { slug: 'villas', name: 'Villas', description: 'Private estates, coastal retreats, and courtyard villas.', iconName: 'Castle', sortOrder: 3 },
      { slug: 'residential-plots', name: 'Residential Plots', description: 'Serviced land parcels ready for bespoke construction.', iconName: 'Map', sortOrder: 4 },
      { slug: 'commercial-properties', name: 'Commercial Properties', description: 'Mixed-use buildings and income-producing assets.', iconName: 'Landmark', sortOrder: 5 },
      { slug: 'shops', name: 'Shops', description: 'Street-front retail suites and high-visibility storefronts.', iconName: 'Store', sortOrder: 6 },
      { slug: 'offices', name: 'Offices', description: 'Class-A commercial offices and executive suites.', iconName: 'Briefcase', sortOrder: 7 },
      { slug: 'agricultural-land', name: 'Agricultural Land', description: 'Fertile acreage, vineyards, and working farm estates.', iconName: 'Trees', sortOrder: 8 },
      { slug: 'industrial-properties', name: 'Industrial Properties', description: 'Warehouses, logistics hubs, and light-industrial parks.', iconName: 'Warehouse', sortOrder: 9 },
    ];
    await db.insert(propertyCategories).values(categorySeed).onConflictDoNothing();
    const cats = await db.select().from(propertyCategories);
    const catBySlug = Object.fromEntries(cats.map((c) => [c.slug, c.id]));

    // 3. Locations
    const locationSeed = [
      {
        slug: 'san-francisco-pacific-heights',
        country: 'United States',
        stateProvince: 'California',
        city: 'San Francisco',
        neighborhood: 'Pacific Heights',
        latitude: '37.7925',
        longitude: '-122.4382',
        description: 'Tree-lined avenues with bay views and historic residences.',
        imageUrl: IMG_PENTHOUSE,
        isPopular: true,
      },
      {
        slug: 'austin-westlake',
        country: 'United States',
        stateProvince: 'Texas',
        city: 'Austin',
        neighborhood: 'Westlake Hills',
        latitude: '30.2969',
        longitude: '-97.8016',
        description: 'Hill-country modern estates minutes from downtown.',
        imageUrl: IMG_HERO,
        isPopular: true,
      },
      {
        slug: 'santa-barbara-montecito',
        country: 'United States',
        stateProvince: 'California',
        city: 'Santa Barbara',
        neighborhood: 'Montecito',
        latitude: '34.4367',
        longitude: '-119.6321',
        description: 'Coastal villas framed by cypress groves and ocean light.',
        imageUrl: IMG_VILLA,
        isPopular: true,
      },
      {
        slug: 'chicago-lincoln-park',
        country: 'United States',
        stateProvince: 'Illinois',
        city: 'Chicago',
        neighborhood: 'Lincoln Park',
        latitude: '41.9214',
        longitude: '-87.6513',
        description: 'Classic limestone family homes near parks and schools.',
        imageUrl: IMG_HOUSE,
        isPopular: true,
      },
      {
        slug: 'seattle-downtown',
        country: 'United States',
        stateProvince: 'Washington',
        city: 'Seattle',
        neighborhood: 'Downtown Core',
        latitude: '47.6062',
        longitude: '-122.3321',
        description: 'Class-A commercial towers and waterfront workspaces.',
        imageUrl: IMG_OFFICE,
        isPopular: false,
      },
      {
        slug: 'miami-brickell',
        country: 'United States',
        stateProvince: 'Florida',
        city: 'Miami',
        neighborhood: 'Brickell',
        latitude: '25.7617',
        longitude: '-80.1918',
        description: 'High-rise residential living and financial district offices.',
        imageUrl: IMG_PENTHOUSE,
        isPopular: true,
      },
    ];
    await db.insert(locations).values(locationSeed).onConflictDoNothing();
    const locs = await db.select().from(locations);
    const locBySlug = Object.fromEntries(locs.map((l) => [l.slug, l.id]));

    // 4. Amenities
    const amenitySeed = [
      { slug: 'parking', name: 'Parking', groupName: 'Essentials' },
      { slug: 'electricity', name: 'Electricity', groupName: 'Utilities' },
      { slug: 'water', name: 'Water Supply', groupName: 'Utilities' },
      { slug: 'gas', name: 'Natural Gas', groupName: 'Utilities' },
      { slug: 'security', name: '24/7 Security', groupName: 'Safety' },
      { slug: 'garden', name: 'Private Garden', groupName: 'Outdoor' },
      { slug: 'balcony', name: 'Balcony / Terrace', groupName: 'Outdoor' },
      { slug: 'internet', name: 'Fiber Internet', groupName: 'Connectivity' },
      { slug: 'pool', name: 'Swimming Pool', groupName: 'Leisure' },
      { slug: 'elevator', name: 'Elevator Access', groupName: 'Building' },
      { slug: 'hvac', name: 'Central Climate Control', groupName: 'Comfort' },
      { slug: 'ev-charging', name: 'EV Charging', groupName: 'Essentials' },
    ];
    await db.insert(amenities).values(amenitySeed).onConflictDoNothing();
    const allAmenities = await db.select().from(amenities);
    const amenBySlug = Object.fromEntries(allAmenities.map((a) => [a.slug, a.id]));

    // 5. Agents (demonstration profiles)
    const agentSeed = [
      {
        slug: 'claire-bennett',
        displayName: 'Claire Bennett',
        designation: 'Managing Broker, Residential',
        experienceYears: 12,
        phone: '+1 415 555 0148',
        whatsapp: '+14155550148',
        email: 'claire.bennett@demo.example',
        city: 'San Francisco',
        bio: 'Specializes in architectural homes, coastal villas, and discreet buyer representation across California.',
        avatarUrl: IMG_AGENT_LEAD,
        isVerified: true,
        isFeatured: true,
        status: 'active',
        ratingAvg: '4.90',
        reviewCount: 18,
      },
      {
        slug: 'david-okonkwo',
        displayName: 'David Okonkwo',
        designation: 'Director, Commercial Leasing',
        experienceYears: 9,
        phone: '+1 206 555 0183',
        whatsapp: '+12065550183',
        email: 'david.okonkwo@demo.example',
        city: 'Seattle',
        bio: 'Advises institutional landlords and growth-stage companies on Class-A office acquisitions and retail flagships.',
        avatarUrl: '',
        isVerified: true,
        isFeatured: true,
        status: 'active',
        ratingAvg: '4.80',
        reviewCount: 11,
      },
      {
        slug: 'hannah-lindstrom',
        displayName: 'Hannah Lindstrom',
        designation: 'Senior Property Advisor',
        experienceYears: 7,
        phone: '+1 312 555 0129',
        whatsapp: '+13125550129',
        email: 'hannah.lindstrom@demo.example',
        city: 'Chicago',
        bio: 'Guides relocating families through neighborhood selection, valuation analysis, and closing logistics.',
        avatarUrl: '',
        isVerified: true,
        isFeatured: true,
        status: 'active',
        ratingAvg: '4.85',
        reviewCount: 14,
      },
      {
        slug: 'rafi-al-mansoor',
        displayName: 'Rafi Al-Mansoor',
        designation: 'Private Client Advisor',
        experienceYears: 10,
        phone: '+1 305 555 0164',
        whatsapp: '+13055550164',
        email: 'rafi.mansoor@demo.example',
        city: 'Miami',
        bio: 'Focuses on waterfront condominiums, investment portfolios, and cross-border residential acquisitions.',
        avatarUrl: '',
        isVerified: false,
        isFeatured: false,
        status: 'active',
        ratingAvg: '4.70',
        reviewCount: 6,
      },
    ];
    await db.insert(agents).values(agentSeed).onConflictDoNothing();
    const allAgents = await db.select().from(agents);
    const agentBySlug = Object.fromEntries(allAgents.map((a) => [a.slug, a.id]));

    // 6. Demo Properties
    const propertySeed = [
      {
        referenceCode: 'CA-1001',
        slug: 'limestone-courtyard-residence-westlake',
        title: 'Limestone Courtyard Residence',
        description:
          'Demo listing. Set on a quiet ridge overlooking greenbelt hills, this contemporary limestone and glass home balances generous entertaining volume with private bedroom wings. Features floor-to-ceiling bronze glazing, a heated lap pool, outdoor fire terrace, chef kitchen with walk-in pantry, and detached studio office.',
        categoryId: catBySlug['houses'],
        locationId: locBySlug['austin-westlake'],
        agentId: agentBySlug['claire-bennett'],
        listingType: 'sale',
        status: 'active',
        price: '2850000',
        currency: 'USD',
        area: '4680',
        areaUnit: 'sq ft',
        bedrooms: 5,
        bathrooms: 4,
        kitchens: 2,
        floors: 2,
        constructionYear: 2024,
        furnishingStatus: 'semi_furnished',
        address: '412 Cedar Ridge Terrace, Westlake Hills, Austin, TX',
        latitude: '30.2969',
        longitude: '-97.8016',
        contactName: 'Claire Bennett',
        contactPhone: '+1 415 555 0148',
        contactEmail: 'claire.bennett@demo.example',
        isFeatured: true,
        isVerified: true,
        viewsCount: 284,
        images: [
          { url: IMG_HERO, caption: 'Evening exterior and reflecting pool', isCover: true, sortOrder: 0 },
          { url: IMG_PENTHOUSE, caption: 'Main living salon with daylight views', isCover: false, sortOrder: 1 },
          { url: IMG_VILLA, caption: 'Pool terrace and limestone elevation', isCover: false, sortOrder: 2 },
        ],
        amenitySlugs: ['parking', 'electricity', 'water', 'gas', 'security', 'garden', 'balcony', 'internet', 'pool', 'hvac', 'ev-charging'],
      },
      {
        referenceCode: 'AE-1002',
        slug: 'cantilevered-coastal-villa-montecito',
        title: 'Cantilevered Coastal Villa',
        description:
          'Demo listing. Dramatic board-formed concrete and warm teak soffits define this ocean-facing hillside villa. Designed around indoor-outdoor coastal living, the residence includes a full-length lap pool, travertine sun deck, panoramic primary suite, and landscaped Mediterranean gardens.',
        categoryId: catBySlug['villas'],
        locationId: locBySlug['santa-barbara-montecito'],
        agentId: agentBySlug['claire-bennett'],
        listingType: 'sale',
        status: 'active',
        price: '4950000',
        currency: 'USD',
        area: '5420',
        areaUnit: 'sq ft',
        bedrooms: 5,
        bathrooms: 5,
        kitchens: 1,
        floors: 3,
        constructionYear: 2023,
        furnishingStatus: 'furnished',
        address: '1180 Cliffside Vista Drive, Montecito, Santa Barbara, CA',
        latitude: '34.4367',
        longitude: '-119.6321',
        contactName: 'Claire Bennett',
        contactPhone: '+1 415 555 0148',
        contactEmail: 'claire.bennett@demo.example',
        isFeatured: true,
        isVerified: true,
        viewsCount: 412,
        images: [
          { url: IMG_VILLA, caption: 'Cantilevered terrace overlooking the bay', isCover: true, sortOrder: 0 },
          { url: IMG_HERO, caption: 'Architectural lighting at dusk', isCover: false, sortOrder: 1 },
          { url: IMG_PENTHOUSE, caption: 'Interior lounge', isCover: false, sortOrder: 2 },
        ],
        amenitySlugs: ['parking', 'electricity', 'water', 'security', 'garden', 'balcony', 'internet', 'pool', 'hvac'],
      },
      {
        referenceCode: 'AE-1003',
        slug: 'corner-skyline-penthouse-pacific-heights',
        title: 'Corner Skyline Penthouse',
        description:
          'Demo listing. Full-floor corner apartment featuring wrap-around steel-framed glazing, wide-plank white oak flooring, custom plaster gallery walls, and unobstructed downtown skyline panoramas. Direct elevator entry, concierge desk, and two deeded EV parking spaces.',
        categoryId: catBySlug['apartments'],
        locationId: locBySlug['san-francisco-pacific-heights'],
        agentId: agentBySlug['rafi-al-mansoor'],
        listingType: 'rent',
        status: 'active',
        price: '12800',
        currency: 'USD',
        area: '2650',
        areaUnit: 'sq ft',
        bedrooms: 3,
        bathrooms: 3,
        kitchens: 1,
        floors: 1,
        constructionYear: 2022,
        furnishingStatus: 'furnished',
        address: '2140 Broadway Street, Suite PH-B, San Francisco, CA',
        latitude: '37.7925',
        longitude: '-122.4382',
        contactName: 'Rafi Al-Mansoor',
        contactPhone: '+1 305 555 0164',
        contactEmail: 'rafi.mansoor@demo.example',
        isFeatured: true,
        isVerified: true,
        viewsCount: 319,
        images: [
          { url: IMG_PENTHOUSE, caption: 'Corner great room with skyline exposure', isCover: true, sortOrder: 0 },
          { url: IMG_OFFICE, caption: 'Architectural building facade', isCover: false, sortOrder: 1 },
        ],
        amenitySlugs: ['parking', 'electricity', 'water', 'security', 'balcony', 'internet', 'elevator', 'hvac', 'ev-charging'],
      },
      {
        referenceCode: 'AE-1004',
        slug: 'gable-stone-family-home-lincoln-park',
        title: 'Gable Stone Family Home',
        description:
          'Demo listing. Thoughtfully crafted suburban residence featuring painted white brick, Indiana limestone gable front, slate roofing, and mature hydrangea gardens. Bright eat-in kitchen, finished lower recreation suite, mudroom, and attached two-car garage.',
        categoryId: catBySlug['houses'],
        locationId: locBySlug['chicago-lincoln-park'],
        agentId: agentBySlug['hannah-lindstrom'],
        listingType: 'sale',
        status: 'active',
        price: '1495000',
        currency: 'USD',
        area: '3620',
        areaUnit: 'sq ft',
        bedrooms: 4,
        bathrooms: 3,
        kitchens: 1,
        floors: 2,
        constructionYear: 2019,
        furnishingStatus: 'unfurnished',
        address: '842 Orchard Lane, Lincoln Park, Chicago, IL',
        latitude: '41.9214',
        longitude: '-87.6513',
        contactName: 'Hannah Lindstrom',
        contactPhone: '+1 312 555 0129',
        contactEmail: 'hannah.lindstrom@demo.example',
        isFeatured: true,
        isVerified: true,
        viewsCount: 198,
        images: [
          { url: IMG_HOUSE, caption: 'Front elevation and landscaped stone path', isCover: true, sortOrder: 0 },
          { url: IMG_PENTHOUSE, caption: 'Sunlit interior living room', isCover: false, sortOrder: 1 },
        ],
        amenitySlugs: ['parking', 'electricity', 'water', 'gas', 'garden', 'internet', 'hvac'],
      },
      {
        referenceCode: 'AE-1005',
        slug: 'meridian-plaza-class-a-office-seattle',
        title: 'Meridian Plaza Class-A Office',
        description:
          'Demo listing. Prime mid-rise commercial office asset with brushed aluminum curtain-wall facade, limestone podium retail, granite pedestrian plaza, flexible floor plates, and LEED-aligned mechanical systems. Ideal for corporate headquarters or institutional hold.',
        categoryId: catBySlug['offices'],
        locationId: locBySlug['seattle-downtown'],
        agentId: agentBySlug['david-okonkwo'],
        listingType: 'commercial',
        status: 'active',
        price: '6800000',
        currency: 'USD',
        area: '18400',
        areaUnit: 'sq ft',
        bedrooms: 0,
        bathrooms: 6,
        kitchens: 2,
        floors: 5,
        constructionYear: 2021,
        furnishingStatus: 'unfurnished',
        address: '500 Fourth Avenue, Downtown Core, Seattle, WA',
        latitude: '47.6062',
        longitude: '-122.3321',
        contactName: 'David Okonkwo',
        contactPhone: '+1 206 555 0183',
        contactEmail: 'david.okonkwo@demo.example',
        isFeatured: true,
        isVerified: true,
        viewsCount: 245,
        images: [
          { url: IMG_OFFICE, caption: 'South facade and pedestrian plaza', isCover: true, sortOrder: 0 },
          { url: IMG_PENTHOUSE, caption: 'Executive tenant lounge concept', isCover: false, sortOrder: 1 },
        ],
        amenitySlugs: ['parking', 'electricity', 'water', 'security', 'internet', 'elevator', 'hvac', 'ev-charging'],
      },
      {
        referenceCode: 'AE-1006',
        slug: 'brickell-bay-executive-apartment',
        title: 'Brickell Bay Executive Suite',
        description:
          'Demo listing. Light-filled two-bedroom residence with floor-to-ceiling windows, stone countertops, private balcony, and direct access to transit and waterfront promenades. Flexible corporate lease terms available.',
        categoryId: catBySlug['apartments'],
        locationId: locBySlug['miami-brickell'],
        agentId: agentBySlug['rafi-al-mansoor'],
        listingType: 'rent',
        status: 'active',
        price: '5400',
        currency: 'USD',
        area: '1480',
        areaUnit: 'sq ft',
        bedrooms: 2,
        bathrooms: 2,
        kitchens: 1,
        floors: 1,
        constructionYear: 2020,
        furnishingStatus: 'furnished',
        address: '920 Brickell Bay Drive, Unit 1804, Miami, FL',
        latitude: '25.7617',
        longitude: '-80.1918',
        contactName: 'Rafi Al-Mansoor',
        contactPhone: '+1 305 555 0164',
        contactEmail: 'rafi.mansoor@demo.example',
        isFeatured: false,
        isVerified: true,
        viewsCount: 162,
        images: [
          { url: IMG_PENTHOUSE, caption: 'Open-plan living room', isCover: true, sortOrder: 0 },
        ],
        amenitySlugs: ['parking', 'electricity', 'water', 'security', 'balcony', 'internet', 'pool', 'elevator', 'hvac'],
      },
      {
        referenceCode: 'AE-1007',
        slug: 'oak-meadow-garden-retail-suite',
        title: 'Fourth Avenue Ground Retail Suite',
        description:
          'Demo listing. Corner commercial shop with double-height storefront glazing, granite entry apron, rear loading corridor, and high weekday foot traffic inside a modern office podium.',
        categoryId: catBySlug['shops'],
        locationId: locBySlug['seattle-downtown'],
        agentId: agentBySlug['david-okonkwo'],
        listingType: 'commercial',
        status: 'active',
        price: '9200',
        currency: 'USD',
        area: '2200',
        areaUnit: 'sq ft',
        bedrooms: 0,
        bathrooms: 2,
        kitchens: 1,
        floors: 1,
        constructionYear: 2021,
        furnishingStatus: 'unfurnished',
        address: '504 Fourth Avenue, Ground Suite, Seattle, WA',
        latitude: '47.6059',
        longitude: '-122.3318',
        contactName: 'David Okonkwo',
        contactPhone: '+1 206 555 0183',
        contactEmail: 'david.okonkwo@demo.example',
        isFeatured: false,
        isVerified: true,
        viewsCount: 118,
        images: [
          { url: IMG_OFFICE, caption: 'Podium storefront frontage', isCover: true, sortOrder: 0 },
        ],
        amenitySlugs: ['electricity', 'water', 'security', 'internet', 'hvac'],
      },
      {
        referenceCode: 'AE-1008',
        slug: 'hill-country-residential-acre-parcel',
        title: 'Ridgeview Serviced Residential Plot',
        description:
          'Demo listing. Gently elevated 0.85-acre corner parcel with underground utilities, mature live oaks, and preliminary architectural massing study approved for a single-family residence.',
        categoryId: catBySlug['residential-plots'],
        locationId: locBySlug['austin-westlake'],
        agentId: agentBySlug['hannah-lindstrom'],
        listingType: 'sale',
        status: 'active',
        price: '640000',
        currency: 'USD',
        area: '37026',
        areaUnit: 'sq ft',
        bedrooms: 0,
        bathrooms: 0,
        kitchens: 0,
        floors: 1,
        constructionYear: null,
        furnishingStatus: 'unfurnished',
        address: 'Lot 14 Ridgeview Loop, Westlake Hills, Austin, TX',
        latitude: '30.2994',
        longitude: '-97.8042',
        contactName: 'Hannah Lindstrom',
        contactPhone: '+1 312 555 0129',
        contactEmail: 'hannah.lindstrom@demo.example',
        isFeatured: false,
        isVerified: false,
        viewsCount: 94,
        images: [
          { url: IMG_HERO, caption: 'Surrounding ridge topography and light', isCover: true, sortOrder: 0 },
        ],
        amenitySlugs: ['electricity', 'water', 'internet'],
      },
      {
        referenceCode: 'AE-1009',
        slug: 'parkside-terrace-townhouse-pending',
        title: 'Parkside Limestone Townhouse',
        description:
          'Demo listing submitted for administrator review. End-unit three-story residence with private garden court, updated stone kitchen, and roof deck.',
        categoryId: catBySlug['houses'],
        locationId: locBySlug['chicago-lincoln-park'],
        agentId: agentBySlug['hannah-lindstrom'],
        listingType: 'sale',
        status: 'pending',
        price: '1180000',
        currency: 'USD',
        area: '2940',
        areaUnit: 'sq ft',
        bedrooms: 4,
        bathrooms: 3,
        kitchens: 1,
        floors: 3,
        constructionYear: 2017,
        furnishingStatus: 'unfurnished',
        address: '1422 Burling Street, Lincoln Park, Chicago, IL',
        latitude: '41.9178',
        longitude: '-87.6479',
        contactName: 'Hannah Lindstrom',
        contactPhone: '+1 312 555 0129',
        contactEmail: 'hannah.lindstrom@demo.example',
        isFeatured: false,
        isVerified: false,
        viewsCount: 15,
        images: [
          { url: IMG_HOUSE, caption: 'Street facade', isCover: true, sortOrder: 0 },
        ],
        amenitySlugs: ['parking', 'electricity', 'water', 'gas', 'garden', 'balcony'],
      },
      {
        referenceCode: 'AE-1010',
        slug: 'cypress-bluff-villa-sold',
        title: 'Cypress Bluff Estate Villa',
        description:
          'Demo completed transaction. Four-bedroom coastal residence featuring limestone terraces and private lap pool.',
        categoryId: catBySlug['villas'],
        locationId: locBySlug['santa-barbara-montecito'],
        agentId: agentBySlug['claire-bennett'],
        listingType: 'sale',
        status: 'sold',
        price: '3790000',
        currency: 'USD',
        area: '4100',
        areaUnit: 'sq ft',
        bedrooms: 4,
        bathrooms: 4,
        kitchens: 1,
        floors: 2,
        constructionYear: 2020,
        furnishingStatus: 'semi_furnished',
        address: '308 Cypress Bluff Lane, Montecito, Santa Barbara, CA',
        latitude: '34.4321',
        longitude: '-119.6285',
        contactName: 'Claire Bennett',
        contactPhone: '+1 415 555 0148',
        contactEmail: 'claire.bennett@demo.example',
        isFeatured: false,
        isVerified: true,
        viewsCount: 522,
        images: [
          { url: IMG_VILLA, caption: 'Exterior pool terrace', isCover: true, sortOrder: 0 },
        ],
        amenitySlugs: ['parking', 'electricity', 'water', 'pool', 'garden', 'security'],
      },
    ];

    let firstPropertyId: number | null = null;
    for (const item of propertySeed) {
      const { images, amenitySlugs, ...propData } = item;
      const inserted = await db
        .insert(properties)
        .values(propData)
        .onConflictDoNothing()
        .returning();

      const propRow =
        inserted[0] ??
        (
          await db
            .select()
            .from(properties)
            .where(eq(properties.referenceCode, propData.referenceCode))
            .limit(1)
        )[0];

      if (!propRow) continue;
      if (firstPropertyId === null) firstPropertyId = propRow.id;

      for (const img of images) {
        await db.insert(propertyImages).values({
          propertyId: propRow.id,
          url: img.url,
          caption: img.caption,
          isCover: img.isCover,
          sortOrder: img.sortOrder,
        });
      }

      for (const aSlug of amenitySlugs) {
        const amenityId = amenBySlug[aSlug];
        if (amenityId) {
          await db
            .insert(propertyAmenities)
            .values({ propertyId: propRow.id, amenityId })
            .onConflictDoNothing();
        }
      }
    }

    // 7. Sample Inquiries (clearly demonstration records)
    if (firstPropertyId) {
      await db.insert(inquiries).values([
        {
          propertyId: firstPropertyId,
          agentId: agentBySlug['claire-bennett'] ?? null,
          inquiryType: 'property',
          name: 'Samuel Carter',
          email: 'samuel.carter@demo.example',
          phone: '+1 512 555 0190',
          subject: 'Private tour request — CA-1001',
          message: 'Hello, we are relocating next quarter and would like to schedule a weekday morning viewing of Limestone Courtyard Residence.',
          status: 'new',
        },
        {
          propertyId: null,
          agentId: agentBySlug['david-okonkwo'] ?? null,
          inquiryType: 'contact',
          name: 'Elena Morales',
          email: 'elena.morales@demo.example',
          phone: '+1 206 555 0171',
          subject: 'Commercial floorplate availability',
          message: 'Looking for 8,000–12,000 sq ft of move-in-ready office space downtown with EV parking.',
          status: 'in_progress',
        },
      ]);

      await db.insert(reviews).values([
        {
          propertyId: firstPropertyId,
          agentId: agentBySlug['claire-bennett'] ?? null,
          authorName: 'Martin Hughes',
          rating: 5,
          comment: 'Clear architectural photography and thorough property disclosures made shortlisting effortless.',
          status: 'approved',
        },
      ]);
    }

    // 8. Testimonials (demo quotes editable in Admin)
    await db.insert(testimonials).values([
      {
        authorName: 'Rachel Kim',
        roleTitle: 'Homebuyer',
        organization: 'Demo Testimonial',
        quote: 'Comparing square footage, neighborhood access, and monthly payments side by side helped us narrow down three serious options in a single weekend.',
        rating: 5,
        isFeatured: true,
        isActive: true,
        sortOrder: 1,
      },
      {
        authorName: 'Thomas Brennan',
        roleTitle: 'Operations Director',
        organization: 'Demo Testimonial',
        quote: 'Listing our podium retail and office suites through the advisor portal streamlined inquiries and kept every prospective tenant organized.',
        rating: 5,
        isFeatured: true,
        isActive: true,
        sortOrder: 2,
      },
      {
        authorName: 'Nadia Haddad',
        roleTitle: 'Property Investor',
        organization: 'Demo Testimonial',
        quote: 'Verified documentation flags and direct advisor contacts saved days of back-and-forth during our last residential acquisition.',
        rating: 5,
        isFeatured: true,
        isActive: true,
        sortOrder: 3,
      },
    ]);

    // 9. Blog Posts
    await db
      .insert(blogPosts)
      .values([
        {
          slug: 'how-to-evaluate-residential-floor-plans',
          title: 'How to Evaluate Residential Floor Plans Before Touring',
          excerpt: 'Key circulation, daylight orientation, and storage benchmarks that separate practical family homes from glossy staging.',
          content:
            'Before scheduling an in-person tour, review the directional orientation of primary living areas. South- and west-facing glazing increases afternoon light while north-facing rooms remain cooler and even throughout the day.\n\nNext, trace circulation paths between entryways, kitchens, and outdoor terraces. Efficient homes minimize dead hallway area and keep utility zones like laundry and mudrooms buffered from formal gathering spaces.\n\nFinally, compare net livable area against gross building footprint so you can benchmark price per square foot accurately across neighborhoods.',
          coverImageUrl: IMG_HOUSE,
          authorName: 'Hannah Lindstrom',
          category: 'Buyer Guides',
          status: 'published',
        },
        {
          slug: 'commercial-leasing-checklist-2026',
          title: 'Commercial Leasing Checklist for Growing Teams',
          excerpt: 'Understanding tenant improvement allowances, base-building systems, and flexible expansion options in Class-A assets.',
          content:
            'When evaluating an office lease beyond headline rent per square foot, examine operating expense pass-throughs, HVAC after-hours rates, and dedicated elevator capacity.\n\nAsk landlords about standard tenant improvement allowances and turnkey delivery schedules so capital budgets remain predictable. For growing organizations, negotiating a right of first refusal on adjacent floor plates protects future expansion without forcing a disruptive move.',
          coverImageUrl: IMG_OFFICE,
          authorName: 'David Okonkwo',
          category: 'Commercial',
          status: 'published',
        },
        {
          slug: 'preparing-a-villa-for-private-listing',
          title: 'Preparing a Luxury Residence for Private Listing',
          excerpt: 'Architectural photography timing, pre-listing documentation, and targeted buyer qualification.',
          content:
            'Well-prepared listings shorten time on market and improve offer quality. Start by compiling structural inspection summaries, utility histories, and architectural drawings into a concise digital disclosure packet.\n\nSchedule exterior photography during late afternoon golden hour when limestone, timber, and glass facades read warmly without harsh overhead shadows. Clear, unhurried documentation signals quality to qualified buyers and their advisors.',
          coverImageUrl: IMG_VILLA,
          authorName: 'Claire Bennett',
          category: 'Seller Advice',
          status: 'published',
        },
      ])
      .onConflictDoNothing();

    // 10. Website Settings (CMS-editable in Admin)
    const defaultSettings = [
      {
        key: 'brand',
        description: 'Official company identity, registered address, contact fields, and social profiles',
        value: {
          siteName: 'CHAUDHAR AZHAR UNIPESSOAL LDA',
          logoUrl: '/assets/ca-logo-monogram.png',
          tagline: 'Residential and commercial real estate sales, rentals, and property management.',
          contactEmail: '',
          contactPhone: '',
          officeAddress: 'Avenida da Liberdade, Nº 144, 2º Dto, 1250-146 Lisboa, Portugal',
          city: 'Lisboa',
          country: 'Portugal',
          websiteUrl: '',
          googleBusinessProfileUrl: 'https://share.google/ftv3kXMbvEyY0wmxD',
          businessHours: '',
          latitude: 38.71937,
          longitude: -9.14415,
          socialLinks: {},
        },
      },
      {
        key: 'hero',
        description: 'Homepage hero copy and photography',
        value: {
          headline: 'Refined real estate representation in Lisbon and beyond.',
          subheadline:
            'Explore residential homes, apartments, villas, rentals, and commercial spaces through a structured property marketplace.',
          heroImageUrl: IMG_HERO,
        },
      },
      {
        key: 'about',
        description: 'About Us editorial content editable by administrators',
        value: {
          intro:
            'CHAUDHAR AZHAR UNIPESSOAL LDA operates across real estate purchase and sale, leasing and rental, property management, and accommodation services. Registered office details are sourced from public corporate registry records; additional profile details remain configurable in the Admin Panel.',
          mission:
            'Deliver clear, dependable real estate representation grounded in verified property documentation and responsive client communication.',
          vision:
            'Build a trusted, modern property marketplace where buyers, tenants, owners, and advisors can transact with confidence.',
          servicesNote:
            'Purchase and sale of real estate properties, leasing and rental coordination, property management, and accommodation inquiries.',
          commitment:
            'We prioritize accuracy over assumption. Company details, contact channels, and property records are published only when verified or confirmed by authorized administrators.',
          values: [
            {
              title: 'Transparency',
              description: 'Property records and company details are kept clear, accurate, and administrator-verified.',
            },
            {
              title: 'Accountability',
              description: 'Customer inquiries and viewing requests are tracked from initial message through advisor follow-up.',
            },
            {
              title: 'Discretion',
              description: 'Client information and listing documentation are handled with professional care.',
            },
            {
              title: 'Service Focus',
              description: 'Dedicated workflows support residential buyers, tenants, property owners, and commercial clients.',
            },
          ],
          notice:
            'Transparency notice: Sample property listings, demonstration advisor profiles, and sample testimonials shown in this marketplace are demonstration data and do not represent confirmed company inventory or personnel until replaced by an administrator.',
        },
      },
      {
        key: 'seo',
        description: 'Default search engine optimization metadata',
        value: {
          metaTitle: 'CHAUDHAR AZHAR UNIPESSOAL LDA — Real Estate Marketplace',
          metaDescription:
            'CHAUDHAR AZHAR UNIPESSOAL LDA — residential and commercial real estate sales, rentals, and property management platform.',
        },
      },
    ];

    for (const s of defaultSettings) {
      await db.insert(websiteSettings).values(s).onConflictDoNothing();
    }

    return { seeded: true };
  } catch (error) {
    console.error('Database seed failed:', error);
    return { seeded: false };
  }
}
