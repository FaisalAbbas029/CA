export type UserRole = 'super_admin' | 'admin' | 'agent' | 'customer';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  role: UserRole;
  status: string;
  bio: string | null;
}

export interface PropertyCategory {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  iconName: string | null;
  sortOrder: number;
  isActive: boolean;
  propertyCount?: number;
}

export interface LocationItem {
  id: number;
  slug: string;
  country: string;
  stateProvince: string | null;
  city: string;
  neighborhood: string | null;
  latitude: string | null;
  longitude: string | null;
  description: string | null;
  imageUrl: string | null;
  isPopular: boolean;
  propertyCount?: number;
}

export interface AmenityItem {
  id: number;
  slug: string;
  name: string;
  groupName: string;
}

export interface AgentSummary {
  id: number;
  userId?: number | null;
  slug: string;
  displayName: string;
  designation: string;
  experienceYears: number;
  phone: string | null;
  whatsapp: string | null;
  email: string;
  city: string | null;
  bio: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
  isFeatured: boolean;
  status: string;
  ratingAvg: string | null;
  reviewCount: number;
  listingCount?: number;
}

export interface PropertyImage {
  id: number;
  url: string;
  caption: string | null;
  isCover: boolean;
  sortOrder: number;
}

export interface PropertySummary {
  id: number;
  referenceCode: string;
  slug: string;
  title: string;
  description: string;
  categoryId: number;
  categoryName?: string;
  categorySlug?: string;
  locationId: number;
  locationCity?: string;
  locationNeighborhood?: string | null;
  locationState?: string | null;
  locationCountry?: string;
  agentId: number | null;
  agentName?: string | null;
  agentPhone?: string | null;
  agentWhatsapp?: string | null;
  agentEmail?: string | null;
  agentAvatar?: string | null;
  agentDesignation?: string | null;
  agentVerified?: boolean;
  ownerUserId: number | null;
  listingType: 'sale' | 'rent' | 'commercial' | string;
  status: string;
  price: string;
  currency: string;
  area: string;
  areaUnit: string;
  bedrooms: number;
  bathrooms: number;
  kitchens: number;
  floors: number;
  constructionYear: number | null;
  furnishingStatus: string;
  address: string;
  latitude: string | null;
  longitude: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  isFeatured: boolean;
  isVerified: boolean;
  rejectionReason: string | null;
  viewsCount: number;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  coverImage?: string | null;
  images?: PropertyImage[];
  amenities?: AmenityItem[];
  isFavorited?: boolean;
  isCompared?: boolean;
  favoritesCount?: number;
  isDemo?: boolean;
}

export interface ReviewItem {
  id: number;
  propertyId: number | null;
  agentId: number | null;
  authorName: string;
  rating: number;
  comment: string;
  status: string;
  createdAt: string;
}

export interface TestimonialItem {
  id: number;
  authorName: string;
  roleTitle: string;
  organization: string | null;
  quote: string;
  rating: number;
  isFeatured: boolean;
  isActive: boolean;
}

export interface BlogPostItem {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverImageUrl: string | null;
  authorName: string;
  category: string;
  status: string;
  publishedAt: string | null;
}

export interface InquiryItem {
  id: number;
  propertyId: number | null;
  propertyTitle?: string | null;
  propertyRef?: string | null;
  agentId: number | null;
  agentName?: string | null;
  inquiryType: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  status: string;
  agentResponse: string | null;
  respondedAt: string | null;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface SavedSearchItem {
  id: number;
  name: string;
  criteria: Record<string, string | number | boolean>;
  emailAlerts: boolean;
  createdAt: string;
}

export interface PublicWebsiteSettings {
  brand: {
    siteName: string;
    logoUrl?: string;
    tagline: string;
    contactEmail: string;
    contactPhone: string;
    officeAddress: string;
    city?: string;
    country?: string;
    websiteUrl?: string;
    googleBusinessProfileUrl?: string;
    businessHours?: string;
    latitude: number;
    longitude: number;
    socialLinks: {
      linkedin?: string;
      instagram?: string;
      facebook?: string;
      youtube?: string;
    };
  };
  hero: {
    headline: string;
    subheadline: string;
    heroImageUrl: string;
  };
  about: {
    intro: string;
    mission: string;
    vision: string;
    commitment?: string;
    servicesNote?: string;
    values: Array<{ title: string; description: string }>;
    notice: string;
  };
  seo: {
    metaTitle: string;
    metaDescription: string;
  };
}
