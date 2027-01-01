import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  label: text('label').notNull(),
  description: text('description').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const permissions = pgTable('permissions', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  label: text('label').notNull(),
  category: text('category').notNull(),
});

export const rolePermissions = pgTable(
  'role_permissions',
  {
    id: serial('id').primaryKey(),
    roleId: integer('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    permissionId: integer('permission_id')
      .notNull()
      .references(() => permissions.id, { onDelete: 'cascade' }),
  },
  (t) => [uniqueIndex('role_permissions_unique_idx').on(t.roleId, t.permissionId)],
);

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    fullName: text('full_name').notNull(),
    phone: text('phone').default(''),
    avatarUrl: text('avatar_url').default(''),
    role: text('role').notNull().default('customer'), // super_admin | admin | agent | customer
    status: text('status').notNull().default('active'), // active | inactive | suspended
    bio: text('bio').default(''),
    initialAdminBootstrapCompleted: boolean('initial_admin_bootstrap_completed')
      .notNull()
      .default(false),
    adminMfaSecretEncrypted: text('admin_mfa_secret_encrypted'),
    adminMfaEnabledAt: timestamp('admin_mfa_enabled_at', { withTimezone: true }),
    adminMfaSetupSecretEncrypted: text('admin_mfa_setup_secret_encrypted'),
    adminMfaSetupTokenHash: text('admin_mfa_setup_token_hash'),
    adminMfaSetupQrIssuedAt: timestamp('admin_mfa_setup_qr_issued_at', { withTimezone: true }),
    adminMfaSetupExpiresAt: timestamp('admin_mfa_setup_expires_at', { withTimezone: true }),
    adminMfaRecoveryCodeHashes: text('admin_mfa_recovery_code_hashes')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    adminMfaLastCounter: integer('admin_mfa_last_counter'),
    adminMfaFailedAttempts: integer('admin_mfa_failed_attempts').notNull().default(0),
    adminMfaLockedUntil: timestamp('admin_mfa_locked_until', { withTimezone: true }),
    adminMfaSessionVersion: integer('admin_mfa_session_version').notNull().default(0),
    lastLoginAt: timestamp('last_login_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('users_role_idx').on(t.role),
    index('users_status_idx').on(t.status),
  ],
);

export const propertyCategories = pgTable('property_categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').default(''),
  iconName: text('icon_name').default('Home'),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const locations = pgTable(
  'locations',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    country: text('country').notNull(),
    stateProvince: text('state_province').default(''),
    city: text('city').notNull(),
    neighborhood: text('neighborhood').default(''),
    latitude: numeric('latitude', { precision: 10, scale: 7 }),
    longitude: numeric('longitude', { precision: 10, scale: 7 }),
    description: text('description').default(''),
    imageUrl: text('image_url').default(''),
    isPopular: boolean('is_popular').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('locations_city_idx').on(t.city)],
);

export const agents = pgTable(
  'agents',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    slug: text('slug').notNull().unique(),
    displayName: text('display_name').notNull(),
    designation: text('designation').notNull().default('Real Estate Advisor'),
    experienceYears: integer('experience_years').notNull().default(1),
    phone: text('phone').default(''),
    whatsapp: text('whatsapp').default(''),
    email: text('email').notNull(),
    city: text('city').default(''),
    bio: text('bio').default(''),
    avatarUrl: text('avatar_url').default(''),
    isVerified: boolean('is_verified').notNull().default(false),
    isFeatured: boolean('is_featured').notNull().default(false),
    status: text('status').notNull().default('active'), // active | suspended
    ratingAvg: numeric('rating_avg', { precision: 3, scale: 2 }).default('0'),
    reviewCount: integer('review_count').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('agents_status_idx').on(t.status)],
);

export const amenities = pgTable('amenities', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  groupName: text('group_name').notNull().default('General'),
});

export const properties = pgTable(
  'properties',
  {
    id: serial('id').primaryKey(),
    referenceCode: text('reference_code').notNull().unique(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    categoryId: integer('category_id')
      .notNull()
      .references(() => propertyCategories.id, { onDelete: 'restrict' }),
    locationId: integer('location_id')
      .notNull()
      .references(() => locations.id, { onDelete: 'restrict' }),
    agentId: integer('agent_id').references(() => agents.id, { onDelete: 'set null' }),
    ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
    listingType: text('listing_type').notNull(), // sale | rent | commercial
    status: text('status').notNull().default('pending'), // draft | pending | approved | rejected | active | sold | rented | expired | archived
    price: numeric('price', { precision: 14, scale: 2 }).notNull(),
    currency: text('currency').notNull().default('USD'),
    area: numeric('area', { precision: 12, scale: 2 }).notNull(),
    areaUnit: text('area_unit').notNull().default('sq ft'),
    bedrooms: integer('bedrooms').notNull().default(0),
    bathrooms: integer('bathrooms').notNull().default(0),
    kitchens: integer('kitchens').notNull().default(0),
    floors: integer('floors').notNull().default(1),
    constructionYear: integer('construction_year'),
    furnishingStatus: text('furnishing_status').notNull().default('unfurnished'), // furnished | semi_furnished | unfurnished
    address: text('address').notNull(),
    latitude: numeric('latitude', { precision: 10, scale: 7 }),
    longitude: numeric('longitude', { precision: 10, scale: 7 }),
    contactName: text('contact_name').default(''),
    contactPhone: text('contact_phone').default(''),
    contactEmail: text('contact_email').default(''),
    isFeatured: boolean('is_featured').notNull().default(false),
    isVerified: boolean('is_verified').notNull().default(false),
    rejectionReason: text('rejection_reason').default(''),
    viewsCount: integer('views_count').notNull().default(0),
    expiresAt: timestamp('expires_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('properties_status_idx').on(t.status),
    index('properties_listing_type_idx').on(t.listingType),
    index('properties_category_idx').on(t.categoryId),
    index('properties_location_idx').on(t.locationId),
    index('properties_price_idx').on(t.price),
    index('properties_featured_idx').on(t.isFeatured),
  ],
);

export const propertyImages = pgTable(
  'property_images',
  {
    id: serial('id').primaryKey(),
    propertyId: integer('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    caption: text('caption').default(''),
    isCover: boolean('is_cover').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('property_images_property_idx').on(t.propertyId)],
);

export const propertyAmenities = pgTable(
  'property_amenities',
  {
    id: serial('id').primaryKey(),
    propertyId: integer('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    amenityId: integer('amenity_id')
      .notNull()
      .references(() => amenities.id, { onDelete: 'cascade' }),
  },
  (t) => [uniqueIndex('property_amenities_unique_idx').on(t.propertyId, t.amenityId)],
);

export const favorites = pgTable(
  'favorites',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    propertyId: integer('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('favorites_user_property_idx').on(t.userId, t.propertyId)],
);

export const propertyComparisons = pgTable(
  'property_comparisons',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    propertyId: integer('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('comparisons_user_property_idx').on(t.userId, t.propertyId)],
);

export const recentlyViewed = pgTable(
  'recently_viewed',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    propertyId: integer('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    viewedAt: timestamp('viewed_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('recently_viewed_user_property_idx').on(t.userId, t.propertyId)],
);

export const inquiries = pgTable(
  'inquiries',
  {
    id: serial('id').primaryKey(),
    propertyId: integer('property_id').references(() => properties.id, { onDelete: 'set null' }),
    agentId: integer('agent_id').references(() => agents.id, { onDelete: 'set null' }),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    assignedToUserId: integer('assigned_to_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    inquiryType: text('inquiry_type').notNull().default('property'), // property | contact | agent
    name: text('name').notNull(),
    email: text('email').notNull(),
    phone: text('phone').default(''),
    subject: text('subject').default(''),
    message: text('message').notNull(),
    status: text('status').notNull().default('new'), // new | in_progress | responded | closed
    agentResponse: text('agent_response').default(''),
    respondedAt: timestamp('responded_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('inquiries_status_idx').on(t.status),
    index('inquiries_agent_idx').on(t.agentId),
    index('inquiries_user_idx').on(t.userId),
  ],
);

export const inquiryMessages = pgTable('inquiry_messages', {
  id: serial('id').primaryKey(),
  inquiryId: integer('inquiry_id')
    .notNull()
    .references(() => inquiries.id, { onDelete: 'cascade' }),
  senderUserId: integer('sender_user_id').references(() => users.id, { onDelete: 'set null' }),
  senderName: text('sender_name').notNull(),
  body: text('body').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reviews = pgTable(
  'reviews',
  {
    id: serial('id').primaryKey(),
    propertyId: integer('property_id').references(() => properties.id, { onDelete: 'cascade' }),
    agentId: integer('agent_id').references(() => agents.id, { onDelete: 'cascade' }),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    authorName: text('author_name').notNull(),
    rating: integer('rating').notNull(),
    comment: text('comment').notNull(),
    status: text('status').notNull().default('approved'), // pending | approved | rejected
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('reviews_property_idx').on(t.propertyId), index('reviews_agent_idx').on(t.agentId)],
);

export const testimonials = pgTable('testimonials', {
  id: serial('id').primaryKey(),
  authorName: text('author_name').notNull(),
  roleTitle: text('role_title').notNull(),
  organization: text('organization').default(''),
  quote: text('quote').notNull(),
  rating: integer('rating').notNull().default(5),
  isFeatured: boolean('is_featured').notNull().default(true),
  isActive: boolean('is_active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    message: text('message').notNull(),
    type: text('type').notNull().default('info'), // info | inquiry | approval | alert
    linkUrl: text('link_url').default(''),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('notifications_user_idx').on(t.userId)],
);

export const savedSearches = pgTable(
  'saved_searches',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    criteria: jsonb('criteria').$type<Record<string, string | number | boolean>>().notNull(),
    emailAlerts: boolean('email_alerts').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('saved_searches_user_idx').on(t.userId)],
);

export const blogPosts = pgTable('blog_posts', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  excerpt: text('excerpt').notNull(),
  content: text('content').notNull(),
  coverImageUrl: text('cover_image_url').default(''),
  authorName: text('author_name').notNull(),
  category: text('category').notNull().default('Market Notes'),
  status: text('status').notNull().default('published'), // draft | published
  publishedAt: timestamp('published_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const websiteSettings = pgTable('website_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull(),
  description: text('description').default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorUserId: integer('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    actorEmail: text('actor_email').default(''),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').default(''),
    details: jsonb('details').$type<Record<string, unknown>>().default({}),
    ipAddress: text('ip_address').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('audit_logs_created_idx').on(t.createdAt)],
);

export const propertiesRelations = relations(properties, ({ one, many }) => ({
  category: one(propertyCategories, {
    fields: [properties.categoryId],
    references: [propertyCategories.id],
  }),
  location: one(locations, {
    fields: [properties.locationId],
    references: [locations.id],
  }),
  agent: one(agents, {
    fields: [properties.agentId],
    references: [agents.id],
  }),
  images: many(propertyImages),
  amenities: many(propertyAmenities),
  reviews: many(reviews),
}));

export const propertyImagesRelations = relations(propertyImages, ({ one }) => ({
  property: one(properties, {
    fields: [propertyImages.propertyId],
    references: [properties.id],
  }),
}));

export const propertyAmenitiesRelations = relations(propertyAmenities, ({ one }) => ({
  property: one(properties, {
    fields: [propertyAmenities.propertyId],
    references: [properties.id],
  }),
  amenity: one(amenities, {
    fields: [propertyAmenities.amenityId],
    references: [amenities.id],
  }),
}));
