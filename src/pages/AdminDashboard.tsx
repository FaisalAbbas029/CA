import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  FolderTree,
  Globe,
  KeyRound,
  LayoutDashboard,
  Loader2,
  MapPin,
  MessageSquare,
  PlusCircle,
  Quote,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import { AdminPagination } from '../components/admin/AdminPagination';
import { AdminMfaGate } from '../components/admin/AdminMfaGate';
import { AdminShell, type AdminNavItem } from '../components/admin/AdminShell';
import { BrandLogo } from '../components/BrandLogo';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AnimatedCounter } from '../components/Motion';
import { PropertyWizard } from '../components/PropertyWizard';
import { SafeImage } from '../components/SafeImage';
import { LanguageSelector } from '../components/LanguageSelector';
import { useAuth } from '../context/AuthContext';
import { LocalizedContent, useTranslation } from '../context/LocaleContext';
import { authFetch } from '../lib/firebase';
import type {
  AgentSummary,
  BlogPostItem,
  InquiryItem,
  LocationItem,
  PropertyCategory,
  PropertySummary,
  ReviewItem,
  TestimonialItem,
  UserProfile,
} from '../types';
import {
  formatAdminRelativeTime,
  matchesSearchQuery,
  paginateItems,
} from '../utils/adminTable';
import { formatCurrency, statusLabel } from '../utils/propertyMath';

type AdminTab =
  | 'dashboard'
  | 'properties'
  | 'add_property'
  | 'approvals'
  | 'categories'
  | 'locations'
  | 'agents'
  | 'users'
  | 'inquiries'
  | 'reviews'
  | 'testimonials'
  | 'blog'
  | 'notifications'
  | 'cms'
  | 'audit';

interface PendingDelete {
  kind: 'property' | 'category' | 'location' | 'testimonial' | 'blog';
  id: number;
  label: string;
}

const CHART_COLORS = ['#111111', '#C9A227', '#252525', '#E4C76B', '#777777', '#8C6D11'];

const TAB_META: Record<AdminTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Overview',
    subtitle: 'Live inventory, inquiries, trends, and platform activity.',
  },
  properties: {
    title: 'Properties',
    subtitle: 'Search, filter, update publishing status, feature, verify, or edit listings.',
  },
  add_property: {
    title: 'Add / Edit Property',
    subtitle: 'Create or update a residential, commercial, or land property listing.',
  },
  approvals: {
    title: 'Pending Approvals',
    subtitle: 'Review newly submitted listings before publishing to the marketplace.',
  },
  categories: {
    title: 'Categories',
    subtitle: 'Organize residential, land, and commercial property classifications.',
  },
  locations: {
    title: 'Locations',
    subtitle: 'Manage city and neighborhood discovery hubs.',
  },
  agents: {
    title: 'Advisors & Agents',
    subtitle: 'Create advisor profiles, verify accounts, and manage directory status.',
  },
  users: {
    title: 'Users & Roles',
    subtitle: 'Assign role permissions and oversee account status.',
  },
  inquiries: {
    title: 'Inquiries',
    subtitle: 'Track incoming buyer, tenant, and contact messages.',
  },
  reviews: {
    title: 'Reviews',
    subtitle: 'Moderate public property feedback before display.',
  },
  testimonials: {
    title: 'Testimonials',
    subtitle: 'Manage client perspective quotes shown on the homepage.',
  },
  blog: {
    title: 'Blog Posts',
    subtitle: 'Publish market insights and buyer guides.',
  },
  notifications: {
    title: 'Broadcasts',
    subtitle: 'Send platform-wide announcements to registered accounts.',
  },
  cms: {
    title: 'Website Content',
    subtitle: 'Manage verified company profile details, hero messaging, About copy, and SEO.',
  },
  audit: {
    title: 'Audit Logs',
    subtitle: 'Chronological record of administrative actions and updates.',
  },
};

function StatusBadge({ value }: { value: string }) {
  const { t } = useTranslation();
  const tone =
    value === 'active' || value === 'approved' || value === 'published' || value === 'responded'
      ? 'border-[#219653]/30 bg-[#219653]/10 text-[#1b7a44]'
      : value === 'pending' || value === 'in_progress' || value === 'new'
        ? 'border-[#C9A227]/40 bg-[#C9A227]/12 text-[#8C6D11]'
        : value === 'rejected' || value === 'suspended'
          ? 'border-[#DC3545]/30 bg-[#DC3545]/10 text-[#DC3545]'
          : 'border-[#EAEAEA] bg-[#F8F8F6] text-[#555555]';

  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider ${tone}`}>
      {t(statusLabel(value))}
    </span>
  );
}

export function AdminDashboard() {
  const { user, settings, loading: authLoading, notify, refreshSettings, signOut } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [editingProp, setEditingProp] = useState<PropertySummary | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [loadingData, setLoadingData] = useState(false);
  const [mfaChecking, setMfaChecking] = useState(true);
  const [mfaVerified, setMfaVerified] = useState(false);
  const [mfaMode, setMfaMode] = useState<'setup' | 'verify' | null>(null);
  const [mfaStatusError, setMfaStatusError] = useState<string | null>(null);

  // Filters & Pagination
  const [propSearch, setPropSearch] = useState('');
  const [propStatusFilter, setPropStatusFilter] = useState('all');
  const [propPage, setPropPage] = useState(1);

  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userPage, setUserPage] = useState(1);

  const [inquiryFilter, setInquiryFilter] = useState('all');
  const [inquiryPage, setInquiryPage] = useState(1);

  const [auditSearch, setAuditSearch] = useState('');
  const [auditPage, setAuditPage] = useState(1);

  // Confirmation & Sign-out state
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [metrics, setMetrics] = useState({
    totalProperties: 0,
    activeListings: 0,
    pendingApprovals: 0,
    soldProperties: 0,
    rentedProperties: 0,
    totalUsers: 0,
    totalAgents: 0,
    totalInquiries: 0,
  });
  const [charts, setCharts] = useState<{
    listingTrends: Array<{ month: string; listings: number; sale: number; rent: number }>;
    listingTypes: Array<{ name: string; count: number }>;
    categoryDistribution: Array<{ name: string; count: number }>;
  }>({ listingTrends: [], listingTypes: [], categoryDistribution: [] });
  const [recentInquiries, setRecentInquiries] = useState<InquiryItem[]>([]);
  const [properties, setProperties] = useState<PropertySummary[]>([]);
  const [categories, setCategories] = useState<PropertyCategory[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [reviews, setReviews] = useState<Array<ReviewItem & { propertyTitle?: string }>>([]);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>([]);
  const [posts, setPosts] = useState<BlogPostItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: number; actorEmail: string; action: string; entityType: string; entityId: string; createdAt: string }>
  >([]);

  // Forms state
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newLoc, setNewLoc] = useState({
    country: 'Portugal',
    stateProvince: '',
    city: '',
    neighborhood: '',
    isPopular: false,
  });
  const [newAgent, setNewAgent] = useState({
    displayName: '',
    designation: 'Property Advisor',
    experienceYears: 3,
    phone: '',
    email: '',
    city: '',
    bio: '',
  });
  const [newTest, setNewTest] = useState({
    authorName: '',
    roleTitle: '',
    organization: '',
    quote: '',
    rating: 5,
  });
  const [newPost, setNewPost] = useState({
    title: '',
    excerpt: '',
    content: '',
    authorName: 'Editorial Desk',
    category: 'Market Notes',
    status: 'published' as 'published' | 'draft',
  });
  const [broadcast, setBroadcast] = useState({
    title: '',
    message: '',
    type: 'info' as 'info' | 'alert' | 'approval',
  });
  const [rejectReasons, setRejectReasons] = useState<Record<number, string>>({});

  // CMS Settings state
  const [brandForm, setBrandForm] = useState({
    siteName: '',
    logoUrl: '',
    tagline: '',
    contactEmail: '',
    contactPhone: '',
    officeAddress: '',
    city: '',
    country: '',
    websiteUrl: '',
    googleBusinessProfileUrl: '',
    businessHours: '',
    latitude: '38.71937',
    longitude: '-9.14415',
    linkedin: '',
    instagram: '',
    facebook: '',
    youtube: '',
  });
  const [heroForm, setHeroForm] = useState({ headline: '', subheadline: '', heroImageUrl: '' });
  const [aboutForm, setAboutForm] = useState({
    intro: '',
    mission: '',
    vision: '',
    servicesNote: '',
    commitment: '',
    notice: '',
  });
  const [seoForm, setSeoForm] = useState({ metaTitle: '', metaDescription: '' });

  const isAdmin = Boolean(user && ['super_admin', 'admin'].includes(user.role));
  const siteName = settings?.brand.siteName || 'CHAUDHARY AZHAR UNIPESSOAL LDA';

  useEffect(() => {
    if (authLoading) return;
    if (!isAdmin) {
      setMfaChecking(false);
      setMfaVerified(false);
      setMfaMode(null);
      return;
    }

    let cancelled = false;
    setMfaChecking(true);
    setMfaStatusError(null);
    void authFetch('/api/admin/mfa/status')
      .then(async (response) => {
        if (!response.ok) {
          let message = 'Unable to verify administrator security status.';
          try {
            const data: unknown = await response.json();
            if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') {
              message = data.error;
            }
          } catch {
            // Keep the explicit fallback message.
          }
          throw new Error(message);
        }
        return response.json() as Promise<{ enabled: boolean; verified: boolean }>;
      })
      .then((status) => {
        if (cancelled) return;
        setMfaVerified(status.verified);
        setMfaMode(status.enabled && !status.verified ? 'verify' : status.enabled ? null : 'setup');
        setMfaChecking(false);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setMfaStatusError(
          error instanceof Error ? error.message : 'Unable to verify administrator security status.',
        );
        setMfaChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, isAdmin, user?.uid]);

  const loadDashboard = useCallback(async () => {
    if (!isAdmin || !mfaVerified) return;
    setLoadingData(true);
    try {
      const [dRes, pRes, cRes, lRes, aRes, uRes, iRes, rRes, tRes, bRes, sRes, alRes] = await Promise.all([
        authFetch('/api/admin/dashboard').then((r) => r.json()),
        authFetch('/api/admin/properties').then((r) => r.json()),
        authFetch('/api/admin/categories').then((r) => r.json()),
        authFetch('/api/admin/locations').then((r) => r.json()),
        authFetch('/api/admin/agents').then((r) => r.json()),
        authFetch('/api/admin/users').then((r) => r.json()),
        authFetch('/api/admin/inquiries').then((r) => r.json()),
        authFetch('/api/admin/reviews').then((r) => r.json()),
        authFetch('/api/admin/testimonials').then((r) => r.json()),
        authFetch('/api/admin/blog').then((r) => r.json()),
        authFetch('/api/admin/settings').then((r) => r.json()),
        authFetch('/api/admin/audit-logs').then((r) => r.json()),
      ]);
      if (dRes.metrics) setMetrics(dRes.metrics);
      if (dRes.charts) setCharts(dRes.charts);
      setRecentInquiries(dRes.recentInquiries || []);
      setProperties(pRes.properties || []);
      setCategories(cRes.categories || []);
      setLocations(lRes.locations || []);
      setAgents(aRes.agents || []);
      setUsersList(uRes.users || []);
      setInquiries(iRes.inquiries || []);
      setReviews(rRes.reviews || []);
      setTestimonials(tRes.testimonials || []);
      setPosts(bRes.posts || []);
      setAuditLogs(alRes.logs || []);

      const settingsMap: Record<string, Record<string, unknown>> = {};
      for (const s of sRes.settings || []) {
        settingsMap[s.key] = s.value;
      }
      if (settingsMap.brand) {
        const b = settingsMap.brand;
        const sl = (b.socialLinks || {}) as Record<string, string>;
        setBrandForm({
          siteName: String(b.siteName || ''),
          logoUrl: String(b.logoUrl || '/assets/ca-logo-monogram.png'),
          tagline: String(b.tagline || ''),
          contactEmail: String(b.contactEmail || ''),
          contactPhone: String(b.contactPhone || ''),
          officeAddress: String(b.officeAddress || ''),
          city: String(b.city || ''),
          country: String(b.country || ''),
          websiteUrl: String(b.websiteUrl || ''),
          googleBusinessProfileUrl: String(b.googleBusinessProfileUrl || ''),
          businessHours: String(b.businessHours || ''),
          latitude: b.latitude != null ? String(b.latitude) : '38.71937',
          longitude: b.longitude != null ? String(b.longitude) : '-9.14415',
          linkedin: String(sl.linkedin || ''),
          instagram: String(sl.instagram || ''),
          facebook: String(sl.facebook || ''),
          youtube: String(sl.youtube || ''),
        });
      }
      if (settingsMap.hero) setHeroForm(settingsMap.hero as typeof heroForm);
      if (settingsMap.about) {
        const ab = settingsMap.about;
        setAboutForm({
          intro: String(ab.intro || ''),
          mission: String(ab.mission || ''),
          vision: String(ab.vision || ''),
          servicesNote: String(ab.servicesNote || ''),
          commitment: String(ab.commitment || ''),
          notice: String(ab.notice || ''),
        });
      }
      if (settingsMap.seo) {
        const seo = settingsMap.seo;
        setSeoForm({
          metaTitle: String(seo.metaTitle || ''),
          metaDescription: String(seo.metaDescription || ''),
        });
      }
    } catch {
      notify('Unable to load admin records.', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin, mfaVerified, notify]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  // Reset pagination cleanly when search/filter changes
  useEffect(() => { setPropPage(1); }, [propSearch, propStatusFilter, globalSearch]);
  useEffect(() => { setUserPage(1); }, [userSearch, userRoleFilter, globalSearch]);
  useEffect(() => { setInquiryPage(1); }, [inquiryFilter, globalSearch]);
  useEffect(() => { setAuditPage(1); }, [auditSearch, globalSearch]);

  const effectivePropSearch = propSearch || globalSearch;
  const effectiveUserSearch = userSearch || globalSearch;
  const effectiveAuditSearch = auditSearch || globalSearch;

  const filteredProperties = useMemo(
    () =>
      properties.filter((p) => {
        if (propStatusFilter !== 'all' && p.status !== propStatusFilter) return false;
        return matchesSearchQuery(effectivePropSearch, [
          p.title,
          p.referenceCode,
          p.categoryName,
          p.address,
          p.status,
        ]);
      }),
    [properties, propStatusFilter, effectivePropSearch],
  );
  const pagedProperties = paginateItems(filteredProperties, propPage, 8);

  const filteredUsers = useMemo(
    () =>
      usersList.filter((u) => {
        if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
        return matchesSearchQuery(effectiveUserSearch, [u.fullName, u.email, u.role, u.status]);
      }),
    [usersList, userRoleFilter, effectiveUserSearch],
  );
  const pagedUsers = paginateItems(filteredUsers, userPage, 8);

  const filteredInquiries = useMemo(
    () =>
      inquiries.filter((inq) => {
        if (inquiryFilter !== 'all' && inq.status !== inquiryFilter) return false;
        return matchesSearchQuery(globalSearch, [
          inq.name,
          inq.email,
          inq.subject,
          inq.propertyTitle,
          inq.message,
        ]);
      }),
    [inquiries, inquiryFilter, globalSearch],
  );
  const pagedInquiries = paginateItems(filteredInquiries, inquiryPage, 8);

  const filteredAuditLogs = useMemo(
    () =>
      auditLogs.filter((l) =>
        matchesSearchQuery(effectiveAuditSearch, [l.actorEmail, l.action, l.entityType, l.entityId]),
      ),
    [auditLogs, effectiveAuditSearch],
  );
  const pagedAuditLogs = paginateItems(filteredAuditLogs, auditPage, 10);

  const pendingProps = useMemo(
    () => properties.filter((p) => p.status === 'pending'),
    [properties],
  );

  // Elegant signing-out transition screen
  if (signingOut) {
    return (
      <LocalizedContent>
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#111111] px-4 text-center text-white">
        <BrandLogo tone="dark" size="lg" showWordmark={false} />
        <Loader2 className="mt-6 h-6 w-6 animate-spin text-[#C9A227]" />
        <h1 className="mt-4 text-xl font-extrabold tracking-tight">Signing you out…</h1>
        <p className="mt-1.5 text-sm text-white/65">Closing your secure administrator session.</p>
      </div>
      </LocalizedContent>
    );
  }

  if (authLoading) {
    return (
      <LocalizedContent>
        <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#111111] px-4 text-center text-white">
          <BrandLogo tone="dark" size="md" showWordmark={false} />
          <Loader2 className="mt-5 h-5 w-5 animate-spin text-[#C9A227]" />
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#E4C76B]">
            {t('Verifying Session')}
          </p>
        </div>
      </LocalizedContent>
    );
  }

  if (!user) {
    return (
      <LocalizedContent>
      <div className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[#111111] px-4 py-10">
        <picture className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          <source type="image/webp" srcSet="/assets/hero/slide-3-pool.webp" />
          <img
            src="/assets/hero/slide-3-pool.jpg"
            alt="Luxury illuminated estate"
            className="hero-kb-zoom-in h-full w-full object-cover object-center opacity-50"
          />
        </picture>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#111111]/95 via-[#111111]/70 to-[#111111]/85"
        />
        <div className="absolute right-4 top-4 z-20">
          <LanguageSelector />
        </div>
        <div className="anim-scale-in relative z-10 w-full max-w-md rounded-2xl border border-[#C9A227]/30 bg-[#FFFFFF] p-6 sm:p-8 text-center shadow-2xl">
          <div className="mx-auto flex justify-center">
            <BrandLogo tone="light" size="md" showWordmark={false} />
          </div>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded border border-[#C9A227]/35 bg-[#C9A227]/12 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#8C6D11]">
            <KeyRound className="h-3 w-3" /> {t('Administrator Portal')}
          </span>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#111111]">
            {t('Admin Sign-In Required')}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#777777]">
            {t('Sign in with an authorized Google administrator account to access inventory controls, analytics, user roles, and company settings for')} {siteName}.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              to="/login?redirect=/admin"
              className="group inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#111111] px-5 py-3 text-sm font-bold text-[#E4C76B] hover:bg-[#252525]"
            >
              <ShieldCheck className="h-4 w-4 text-[#C9A227]" />
              {t('Continue with Google Account')}
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#EAEAEA] px-5 py-2.5 text-xs font-semibold text-[#777777] hover:border-[#C9A227] hover:text-[#111111]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Marketplace
            </Link>
          </div>
        </div>
      </div>
      </LocalizedContent>
    );
  }

  // Luxury access-denied gate for non-admin accounts
  if (!isAdmin) {
    return (
      <LocalizedContent>
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#F8F8F6] px-4 py-10">
        <div className="anim-scale-in w-full max-w-md rounded-2xl border border-[#EAEAEA] bg-white p-6 sm:p-8 text-center shadow-lg">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#DC3545]/25 bg-[#DC3545]/8 text-[#DC3545]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#111111]">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#777777]">
            Your account (<span className="font-semibold text-[#111111] break-all">{user.email}</span>) is
            assigned the <strong className="text-[#111111]">{statusLabel(user.role)}</strong> role. Only
            Admins or Super Admins can open the management console.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              to="/dashboard"
              className="rounded-lg bg-[#111111] px-5 py-3 text-sm font-bold text-[#E4C76B] hover:bg-[#252525]"
            >
              Go to Customer Dashboard
            </Link>
            <Link
              to="/"
              className="rounded-lg border border-[#EAEAEA] px-5 py-2.5 text-xs font-semibold text-[#777777] hover:text-[#111111]"
            >
              Return to Marketplace
            </Link>
          </div>
        </div>
      </div>
      </LocalizedContent>
    );
  }

  if (mfaChecking) {
    return (
      <LocalizedContent>
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#111111] px-4 text-center text-white">
        <BrandLogo tone="dark" size="md" showWordmark={false} />
        <Loader2 className="mt-5 h-5 w-5 animate-spin text-[#C9A227]" />
        <p className="mt-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#E4C76B]">
          Verifying administrator security
        </p>
      </div>
      </LocalizedContent>
    );
  }

  if (mfaStatusError) {
    return (
      <LocalizedContent>
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#F8F8F6] px-4 py-8">
        <div className="w-full max-w-lg rounded-2xl border border-[#EAEAEA] bg-white p-6 text-center shadow-lg sm:p-8">
          <ShieldAlert className="mx-auto h-8 w-8 text-[#DC3545]" />
          <h1 className="mt-4 text-xl font-extrabold text-[#111111]">Security check unavailable</h1>
          <p role="alert" className="mt-2 text-sm leading-relaxed text-[#777777]">
            {mfaStatusError}
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-[#111111] px-5 py-3 text-sm font-bold text-[#E4C76B]"
            >
              Retry security check
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-lg border border-[#EAEAEA] px-5 py-3 text-sm font-semibold text-[#555555]"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
      </LocalizedContent>
    );
  }

  if (!mfaVerified && mfaMode) {
    return (
      <AdminMfaGate
        email={user.email}
        mode={mfaMode}
        onVerified={() => {
          setMfaVerified(true);
          setMfaMode(null);
        }}
        onSignOut={() => void signOut()}
      />
    );
  }

  const approveProp = async (id: number) => {
    const res = await authFetch(`/api/admin/properties/${id}/approve`, { method: 'PATCH' });
    if (res.ok) {
      notify('Property approved and published.', 'success');
      void loadDashboard();
    } else {
      notify('Unable to approve listing.', 'error');
    }
  };

  const rejectProp = async (id: number) => {
    const reason = rejectReasons[id] || 'Incomplete documentation or photo quality.';
    const res = await authFetch(`/api/admin/properties/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
    if (res.ok) {
      notify('Listing rejected with reason.', 'info');
      void loadDashboard();
    } else {
      notify('Unable to reject listing.', 'error');
    }
  };

  const updatePropFlags = async (id: number, body: Record<string, unknown>) => {
    const res = await authFetch(`/api/admin/properties/${id}/flags`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    if (res.ok) {
      notify('Property updated.', 'success');
      void loadDashboard();
    } else {
      notify('Unable to update property.', 'error');
    }
  };

  const executePendingDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      let url = '';
      if (pendingDelete.kind === 'property') url = `/api/properties/${pendingDelete.id}`;
      if (pendingDelete.kind === 'category') url = `/api/admin/categories/${pendingDelete.id}`;
      if (pendingDelete.kind === 'location') url = `/api/admin/locations/${pendingDelete.id}`;
      if (pendingDelete.kind === 'testimonial') url = `/api/admin/testimonials/${pendingDelete.id}`;
      if (pendingDelete.kind === 'blog') url = `/api/admin/blog/${pendingDelete.id}`;

      const res = await authFetch(url, { method: 'DELETE' });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        notify(d.error || `Unable to delete ${pendingDelete.kind}. It may be in use.`, 'error');
      } else {
        notify(`Deleted ${pendingDelete.label}.`, 'info');
        void loadDashboard();
      }
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  const handleConfirmSignOut = async () => {
    setSignOutConfirmOpen(false);
    setSigningOut(true);
    try {
      await signOut();
      navigate('/login?redirect=/admin', { replace: true });
    } catch {
      setSigningOut(false);
      notify('Unable to sign out right now.', 'error');
    }
  };

  const saveCmsKey = async (key: string, value: Record<string, unknown>) => {
    const res = await authFetch(`/api/admin/settings/${key}`, {
      method: 'PUT',
      body: JSON.stringify({ value }),
    });
    if (res.ok) {
      await refreshSettings();
      notify(`Saved ${key} content settings.`, 'success');
    } else {
      notify('Failed to save settings.', 'error');
    }
  };

  const navItems: Array<AdminNavItem<AdminTab>> = [
    { key: 'dashboard', label: t('Dashboard'), icon: LayoutDashboard, section: t('Overview') },
    { key: 'properties', label: t('Properties'), badge: properties.length, icon: Building2, section: t('Inventory') },
    { key: 'add_property', label: t('Add Property'), icon: PlusCircle, section: t('Inventory') },
    { key: 'approvals', label: t('Pending Queue'), badge: pendingProps.length, icon: Clock, section: t('Inventory') },
    { key: 'categories', label: t('Categories'), icon: FolderTree, section: t('Inventory') },
    { key: 'locations', label: t('Locations'), icon: MapPin, section: t('Inventory') },
    { key: 'agents', label: t('Advisors & Agents'), icon: Users, section: t('People & Leads') },
    { key: 'users', label: t('Users & Roles'), icon: ShieldAlert, section: t('People & Leads') },
    { key: 'inquiries', label: t('Inquiries'), badge: inquiries.filter((i) => i.status === 'new').length, icon: MessageSquare, section: t('People & Leads') },
    { key: 'reviews', label: t('Reviews'), icon: Star, section: t('People & Leads') },
    { key: 'testimonials', label: t('Testimonials'), icon: Quote, section: t('Content & System') },
    { key: 'blog', label: t('Blog Posts'), icon: FileText, section: t('Content & System') },
    { key: 'notifications', label: t('Broadcasts'), icon: Bell, section: t('Content & System') },
    { key: 'cms', label: t('Website Content'), icon: Globe, section: t('Content & System') },
    { key: 'audit', label: t('Audit Logs'), icon: ClipboardList, section: t('Content & System') },
  ];

  const meta = TAB_META[tab];

  return (
    <LocalizedContent>
    <>
      <AdminShell
        user={user}
        siteName={siteName}
        navItems={navItems}
        activeTab={tab}
        pageTitle={t(meta.title)}
        pageSubtitle={t(meta.subtitle)}
        pendingCount={pendingProps.length}
        globalSearch={globalSearch}
        onGlobalSearchChange={setGlobalSearch}
        onTabChange={(next) => {
          if (next !== 'add_property') setEditingProp(null);
          setTab(next);
        }}
        onRequestSignOut={() => setSignOutConfirmOpen(true)}
      >
        <div key={tab} className="anim-fade-in space-y-6">
          {/* Mobile Global Search indicator when active */}
          {globalSearch.trim() && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#C9A227]/35 bg-[#C9A227]/8 px-3.5 py-2 text-xs">
              <span className="text-[#111111]">
                Filtering by <strong>“{globalSearch}”</strong>
              </span>
              <button
                type="button"
                onClick={() => setGlobalSearch('')}
                className="font-bold text-[#8C6D11] hover:text-[#111111] cursor-pointer"
              >
                Clear search
              </button>
            </div>
          )}

          {loadingData && tab === 'dashboard' && metrics.totalProperties === 0 && (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-24 rounded-xl border border-[#EAEAEA] skeleton-shimmer" />
              ))}
            </div>
          )}

          {/* 1. DASHBOARD OVERVIEW */}
          {tab === 'dashboard' && (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-[#777777] lg:hidden">{meta.subtitle}</p>
                <div className="hidden lg:block" />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTab('approvals')}
                    className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white px-3.5 py-2 text-xs font-semibold text-[#111111] hover:border-[#C9A227] cursor-pointer"
                  >
                    <Clock className="h-3.5 w-3.5 text-[#C9A227]" />
                    Review Queue ({pendingProps.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => { setEditingProp(null); setTab('add_property'); }}
                    className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg bg-[#C9A227] px-4 py-2 text-xs font-bold text-[#111111] hover:bg-[#E4C76B] cursor-pointer"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    Add Property
                  </button>
                </div>
              </div>

              {/* KPI Stats Cards */}
              <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 xl:grid-cols-4 sm:gap-4">
                {[
                  { label: 'Total Properties', value: metrics.totalProperties, icon: Building2, accent: 'bg-[#111111] text-[#E4C76B]' },
                  { label: 'Active Listings', value: metrics.activeListings, icon: CheckCircle2, accent: 'bg-[#219653]/12 text-[#219653]' },
                  { label: 'Pending Approvals', value: metrics.pendingApprovals, icon: Clock, accent: 'bg-[#C9A227]/15 text-[#8C6D11]' },
                  { label: 'Sold Properties', value: metrics.soldProperties, icon: TrendingUp, accent: 'bg-[#111111]/8 text-[#111111]' },
                  { label: 'Rented Properties', value: metrics.rentedProperties, icon: KeyRound, accent: 'bg-[#111111]/8 text-[#111111]' },
                  { label: 'Total Users', value: metrics.totalUsers, icon: Users, accent: 'bg-[#111111]/8 text-[#111111]' },
                  { label: 'Total Advisors', value: metrics.totalAgents, icon: ShieldCheck, accent: 'bg-[#C9A227]/15 text-[#8C6D11]' },
                  { label: 'Total Inquiries', value: metrics.totalInquiries, icon: MessageSquare, accent: 'bg-[#111111] text-[#E4C76B]' },
                ].map((c) => {
                  const Icon = c.icon;
                  return (
                    <div
                      key={c.label}
                      className="flex h-full items-start justify-between gap-3 rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-5 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-[#C9A227]/50 hover:shadow-md"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#777777] truncate">{c.label}</p>
                        <p className="mt-1.5 text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#111111] tabular-nums">
                          <AnimatedCounter value={c.value} />
                        </p>
                      </div>
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${c.accent}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Analytics Charts */}
              {charts.listingTrends.length > 0 && (
                <div className="min-w-0 rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-[#111111]">Listing Activity Trends</h2>
                      <p className="text-xs text-[#777777]">Monthly published sale and rental listings.</p>
                    </div>
                  </div>
                  <div className="h-64 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={charts.listingTrends} margin={{ top: 6, right: 10, left: -12, bottom: 0 }}>
                        <defs>
                          <linearGradient id="goldArea" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#C9A227" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#C9A227" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EAEAEA" />
                        <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#777777' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#777777' }} width={36} />
                        <Tooltip />
                        <Area type="monotone" dataKey="listings" stroke="#111111" strokeWidth={2} fill="url(#goldArea)" />
                        <Area type="monotone" dataKey="sale" stroke="#C9A227" strokeWidth={1.75} fillOpacity={0} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="min-w-0 rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6">
                  <h2 className="text-sm font-bold text-[#111111]">Listing Type Breakdown</h2>
                  <p className="mt-0.5 mb-4 text-xs text-[#777777]">Distribution across sale, rent, and commercial.</p>
                  <div className="h-64 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={charts.listingTypes} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EAEAEA" />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#777777' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#777777' }} width={36} />
                        <Tooltip />
                        <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                          {charts.listingTypes.map((_, idx) => (
                            <Cell key={idx} fill={idx % 2 === 0 ? '#111111' : '#C9A227'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="min-w-0 rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6">
                  <h2 className="text-sm font-bold text-[#111111]">Category Distribution</h2>
                  <p className="mt-0.5 mb-4 text-xs text-[#777777]">Share of inventory by property category.</p>
                  <div className="h-56 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={charts.categoryDistribution}
                          dataKey="count"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={78}
                          paddingAngle={2}
                        >
                          {charts.categoryDistribution.map((_, idx) => (
                            <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-[#555555]">
                    {charts.categoryDistribution.map((entry, idx) => (
                      <span key={entry.name} className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        <span>{entry.name}</span>
                        <span className="font-bold text-[#111111] tabular-nums">({entry.count})</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Recent Inquiries & Activity */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="min-w-0 rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#111111]">Recent Inquiries</h2>
                    <button
                      type="button"
                      onClick={() => setTab('inquiries')}
                      className="text-xs font-semibold text-[#8C6D11] hover:text-[#111111] cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  {recentInquiries.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#777777]">No inquiries received yet.</p>
                  ) : (
                    <div className="divide-y divide-[#EAEAEA]">
                      {recentInquiries.slice(0, 5).map((inq) => (
                        <div key={inq.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-[#111111] truncate">{inq.name}</p>
                            <p className="text-xs text-[#777777] truncate">{inq.subject || 'Property Inquiry'}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <StatusBadge value={inq.status} />
                            {inq.createdAt && (
                              <span className="text-[10.5px] text-[#777777] tabular-nums">
                                {formatAdminRelativeTime(inq.createdAt)}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="min-w-0 rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#111111]">Recent Listings</h2>
                    <button
                      type="button"
                      onClick={() => setTab('properties')}
                      className="text-xs font-semibold text-[#8C6D11] hover:text-[#111111] cursor-pointer"
                    >
                      Manage
                    </button>
                  </div>
                  {properties.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#777777]">No listings added yet.</p>
                  ) : (
                    <div className="divide-y divide-[#EAEAEA]">
                      {properties.slice(0, 5).map((p) => (
                        <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                          <div className="min-w-0 flex-1">
                            <Link
                              to={`/properties/${p.slug}`}
                              className="block truncate text-sm font-bold text-[#111111] hover:text-[#8C6D11]"
                            >
                              {p.title}
                            </Link>
                            <p className="text-xs text-[#777777] font-mono truncate">
                              {p.referenceCode} · {formatCurrency(p.price, p.currency)}
                            </p>
                          </div>
                          <StatusBadge value={p.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* 2. MANAGE PROPERTIES (Desktop Table + Mobile Cards + Filter & Pagination) */}
          {tab === 'properties' && (
            <div className="min-w-0 rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6">
              <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
                    <input
                      type="search"
                      value={propSearch}
                      onChange={(e) => setPropSearch(e.target.value)}
                      placeholder="Search title, ref code, category…"
                      className="w-full rounded-lg border border-[#EAEAEA] bg-[#F8F8F6] py-2 pl-9 pr-3 text-sm focus:border-[#C9A227] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <select
                    value={propStatusFilter}
                    onChange={(e) => setPropStatusFilter(e.target.value)}
                    aria-label="Filter properties by status"
                    className="w-full sm:w-auto rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-sm focus:border-[#C9A227] focus:outline-none"
                  >
                    <option value="all">All Statuses</option>
                    {['draft', 'pending', 'approved', 'rejected', 'active', 'sold', 'rented', 'expired', 'archived'].map((st) => (
                      <option key={st} value={st}>{statusLabel(st)}</option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => { setEditingProp(null); setTab('add_property'); }}
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-[#C9A227] px-4 py-2.5 text-xs font-bold text-[#111111] hover:bg-[#E4C76B] cursor-pointer whitespace-nowrap"
                >
                  <PlusCircle className="h-4 w-4" />
                  Add Property
                </button>
              </div>

              {pagedProperties.items.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#EAEAEA] bg-[#F8F8F6] py-10 text-center text-sm text-[#777777]">
                  No properties match your current filter.
                </div>
              ) : (
                <>
                  {/* Mobile Card Layout (< md) */}
                  <div className="space-y-3 md:hidden">
                    {pagedProperties.items.map((p) => (
                      <div key={p.id} className="rounded-xl border border-[#EAEAEA] bg-[#FAF9F7] p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link to={`/properties/${p.slug}`} className="block font-bold text-sm text-[#111111] hover:text-[#8C6D11] break-words">
                              {p.title}
                            </Link>
                            <p className="mt-0.5 font-mono text-[11px] text-[#777777]">
                              {p.referenceCode} · {p.categoryName}
                            </p>
                          </div>
                          <StatusBadge value={p.status} />
                        </div>
                        <p className="text-base font-extrabold text-[#111111] tabular-nums">
                          {formatCurrency(p.price, p.currency)}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <select
                            value={p.status}
                            aria-label={`Status for ${p.title}`}
                            onChange={(e) => void updatePropFlags(p.id, { status: e.target.value })}
                            className="flex-1 min-w-[130px] rounded-lg border border-[#EAEAEA] bg-white px-2.5 py-2 text-xs"
                          >
                            {['draft', 'pending', 'approved', 'rejected', 'active', 'sold', 'rented', 'expired', 'archived'].map((st) => (
                              <option key={st} value={st}>{statusLabel(st)}</option>
                            ))}
                          </select>
                          <label className="inline-flex items-center gap-1.5 font-medium text-[#111111]">
                            <input
                              type="checkbox"
                              checked={p.isFeatured}
                              onChange={(e) => void updatePropFlags(p.id, { isFeatured: e.target.checked })}
                              className="h-4 w-4 accent-[#C9A227]"
                            />
                            Featured
                          </label>
                          <label className="inline-flex items-center gap-1.5 font-medium text-[#111111]">
                            <input
                              type="checkbox"
                              checked={p.isVerified}
                              onChange={(e) => void updatePropFlags(p.id, { isVerified: e.target.checked })}
                              className="h-4 w-4 accent-[#219653]"
                            />
                            Verified
                          </label>
                        </div>
                        <div className="flex items-center gap-2 border-t border-[#EAEAEA] pt-3">
                          <button
                            type="button"
                            onClick={() => { setEditingProp(p); setTab('add_property'); }}
                            className="flex-1 rounded-lg border border-[#EAEAEA] bg-white py-2 text-xs font-bold text-[#111111] hover:border-[#C9A227] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete({ kind: 'property', id: p.id, label: p.title })}
                            className="flex-1 rounded-lg border border-[#DC3545]/30 bg-white py-2 text-xs font-bold text-[#DC3545] hover:bg-[#DC3545]/5 cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Tablet / Desktop Table (md+) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full min-w-[720px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#EAEAEA] text-[11px] uppercase tracking-wider text-[#777777]">
                          <th className="py-3 pr-3">Title & Ref</th>
                          <th className="py-3 px-2">Price</th>
                          <th className="py-3 px-2">Status</th>
                          <th className="py-3 px-2">Featured</th>
                          <th className="py-3 px-2">Verified</th>
                          <th className="py-3 pl-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAEAEA] tabular-nums">
                        {pagedProperties.items.map((p) => (
                          <tr key={p.id} className="transition-colors hover:bg-[#F8F8F6]/80">
                            <td className="py-3.5 pr-3">
                              <Link to={`/properties/${p.slug}`} className="font-bold text-[#111111] hover:text-[#8C6D11]">
                                {p.title}
                              </Link>
                              <p className="mt-0.5 text-[#777777] font-mono">{p.referenceCode} · {p.categoryName}</p>
                            </td>
                            <td className="px-2 font-bold text-[#111111] whitespace-nowrap">
                              {formatCurrency(p.price, p.currency)}
                            </td>
                            <td className="px-2">
                              <select
                                value={p.status}
                                aria-label={`Status for ${p.title}`}
                                onChange={(e) => void updatePropFlags(p.id, { status: e.target.value })}
                                className="rounded-md border border-[#EAEAEA] bg-white px-2.5 py-1.5 text-xs focus:border-[#C9A227] focus:outline-none"
                              >
                                {['draft', 'pending', 'approved', 'rejected', 'active', 'sold', 'rented', 'expired', 'archived'].map((st) => (
                                  <option key={st} value={st}>{statusLabel(st)}</option>
                                ))}
                              </select>
                            </td>
                            <td className="px-2">
                              <input
                                type="checkbox"
                                checked={p.isFeatured}
                                aria-label={`Mark ${p.title} featured`}
                                onChange={(e) => void updatePropFlags(p.id, { isFeatured: e.target.checked })}
                                className="h-4 w-4 accent-[#C9A227] cursor-pointer"
                              />
                            </td>
                            <td className="px-2">
                              <input
                                type="checkbox"
                                checked={p.isVerified}
                                aria-label={`Mark ${p.title} verified`}
                                onChange={(e) => void updatePropFlags(p.id, { isVerified: e.target.checked })}
                                className="h-4 w-4 accent-[#219653] cursor-pointer"
                              />
                            </td>
                            <td className="pl-2 text-right space-x-3 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => { setEditingProp(p); setTab('add_property'); }}
                                className="font-bold text-[#111111] hover:text-[#8C6D11] cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDelete({ kind: 'property', id: p.id, label: p.title })}
                                className="font-bold text-[#DC3545] hover:opacity-75 cursor-pointer"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              <AdminPagination
                page={pagedProperties.page}
                totalPages={pagedProperties.totalPages}
                totalItems={pagedProperties.totalItems}
                startIndex={pagedProperties.startIndex}
                endIndex={pagedProperties.endIndex}
                label="properties"
                onPageChange={setPropPage}
              />
            </div>
          )}

          {/* 3. ADD / EDIT PROPERTY */}
          {tab === 'add_property' && (
            <PropertyWizard
              initialProperty={editingProp}
              isAdmin
              onSuccess={() => {
                setEditingProp(null);
                setTab('properties');
                void loadDashboard();
              }}
              onCancel={() => {
                setEditingProp(null);
                setTab('properties');
              }}
            />
          )}

          {/* 4. PENDING APPROVALS */}
          {tab === 'approvals' && (
            <div className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6 space-y-4">
              <h2 className="text-lg font-extrabold text-[#111111]">
                Pending Approval Queue ({pendingProps.length})
              </h2>
              {pendingProps.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#EAEAEA] bg-[#F8F8F6] py-10 text-center text-sm text-[#777777]">
                  All submissions have been reviewed. No properties are waiting for approval.
                </div>
              ) : (
                pendingProps.map((p) => (
                  <div key={p.id} className="rounded-xl border border-[#EAEAEA] bg-[#FAF9F7] p-4 sm:p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-[#111111] break-words">{p.title}</p>
                        <p className="mt-0.5 text-xs text-[#777777] break-words">
                          {p.referenceCode} · {p.address} · <strong className="text-[#111111]">{formatCurrency(p.price, p.currency)}</strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void approveProp(p.id)}
                        className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#219653] px-4 py-2 text-xs font-bold text-white hover:bg-[#1b7a44] cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Verify
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed text-[#252525]">{p.description}</p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={rejectReasons[p.id] || ''}
                        onChange={(e) => setRejectReasons((prev) => ({ ...prev, [p.id]: e.target.value }))}
                        placeholder="Rejection reason if declining…"
                        className="w-full sm:flex-1 rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void rejectProp(p.id)}
                        className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#DC3545] bg-white px-4 py-2 text-xs font-bold text-[#DC3545] hover:bg-[#DC3545]/5 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 5. CATEGORIES */}
          {tab === 'categories' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  const res = await authFetch('/api/admin/categories', {
                    method: 'POST',
                    body: JSON.stringify({ name: newCatName, description: newCatDesc }),
                  });
                  if (res.ok) {
                    setNewCatName('');
                    setNewCatDesc('');
                    notify('Category added.', 'success');
                    void loadDashboard();
                  } else {
                    notify('Unable to add category.', 'error');
                  }
                }}
                className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-5 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end"
              >
                <label className="block sm:col-span-4">
                  <span className="text-xs font-semibold text-[#111111]">Category Name *</span>
                  <input type="text" required value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="e.g. Villas" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" />
                </label>
                <label className="block sm:col-span-6">
                  <span className="text-xs font-semibold text-[#111111]">Short Description</span>
                  <input type="text" value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} placeholder="Luxury standalone homes…" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" />
                </label>
                <button type="submit" className="sm:col-span-2 w-full rounded-lg bg-[#111111] px-4 py-2.5 text-xs font-bold text-[#E4C76B] hover:bg-[#252525] cursor-pointer">
                  Add Category
                </button>
              </form>

              <div className="rounded-xl border border-[#EAEAEA] bg-white divide-y divide-[#EAEAEA]">
                {categories.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#111111]">{c.name}</p>
                      <p className="text-xs text-[#777777] break-words">{c.description}</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete category ${c.name}`}
                      onClick={() => setPendingDelete({ kind: 'category', id: c.id, label: c.name })}
                      className="rounded-md p-2 text-[#DC3545] hover:bg-[#DC3545]/8 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. LOCATIONS */}
          {tab === 'locations' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  const res = await authFetch('/api/admin/locations', { method: 'POST', body: JSON.stringify(newLoc) });
                  if (res.ok) {
                    setNewLoc({ country: 'Portugal', stateProvince: '', city: '', neighborhood: '', isPopular: false });
                    notify('Location added.', 'success');
                    void loadDashboard();
                  } else {
                    notify('Unable to add location.', 'error');
                  }
                }}
                className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
              >
                <label className="block"><span className="text-xs font-semibold text-[#111111]">City *</span><input type="text" required value={newLoc.city} onChange={(e) => setNewLoc({ ...newLoc, city: e.target.value })} placeholder="Lisboa" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Neighborhood</span><input type="text" value={newLoc.neighborhood} onChange={(e) => setNewLoc({ ...newLoc, neighborhood: e.target.value })} placeholder="Chiado" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold text-[#111111]">State / District</span><input type="text" value={newLoc.stateProvince} onChange={(e) => setNewLoc({ ...newLoc, stateProvince: e.target.value })} placeholder="Lisbon" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Country *</span><input type="text" required value={newLoc.country} onChange={(e) => setNewLoc({ ...newLoc, country: e.target.value })} placeholder="Portugal" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <button type="submit" className="w-full rounded-lg bg-[#111111] px-4 py-2.5 text-xs font-bold text-[#E4C76B] hover:bg-[#252525] sm:col-span-2 lg:col-span-1 cursor-pointer">
                  Add Location
                </button>
              </form>

              <div className="rounded-xl border border-[#EAEAEA] bg-white divide-y divide-[#EAEAEA]">
                {locations.map((l) => (
                  <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#111111]">{l.neighborhood ? `${l.neighborhood}, ${l.city}` : l.city}</p>
                      <p className="text-xs text-[#777777]">{l.stateProvince ? `${l.stateProvince}, ` : ''}{l.country}</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete location ${l.city}`}
                      onClick={() => setPendingDelete({ kind: 'location', id: l.id, label: l.neighborhood || l.city })}
                      className="rounded-md p-2 text-[#DC3545] hover:bg-[#DC3545]/8 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. AGENTS */}
          {tab === 'agents' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  const res = await authFetch('/api/admin/agents', { method: 'POST', body: JSON.stringify(newAgent) });
                  if (res.ok) {
                    setNewAgent({ displayName: '', designation: 'Property Advisor', experienceYears: 3, phone: '', email: '', city: '', bio: '' });
                    notify('Advisor profile created.', 'success');
                    void loadDashboard();
                  } else {
                    notify('Unable to create advisor.', 'error');
                  }
                }}
                className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
              >
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Full Name *</span><input type="text" required value={newAgent.displayName} onChange={(e) => setNewAgent({ ...newAgent, displayName: e.target.value })} placeholder="Advisor name" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Email *</span><input type="email" required value={newAgent.email} onChange={(e) => setNewAgent({ ...newAgent, email: e.target.value })} placeholder="advisor@domain.com" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold text-[#111111]">City</span><input type="text" value={newAgent.city} onChange={(e) => setNewAgent({ ...newAgent, city: e.target.value })} placeholder="Lisboa" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <button type="submit" className="w-full rounded-lg bg-[#111111] px-4 py-2.5 text-xs font-bold text-[#E4C76B] hover:bg-[#252525] cursor-pointer">
                  Create Advisor
                </button>
              </form>

              <div className="rounded-xl border border-[#EAEAEA] bg-white divide-y divide-[#EAEAEA]">
                {agents.map((ag) => (
                  <div key={ag.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 text-sm">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-[#111111]">{ag.displayName}</p>
                        {ag.isVerified && <StatusBadge value="approved" />}
                        {ag.status !== 'active' && <StatusBadge value={ag.status} />}
                      </div>
                      <p className="mt-0.5 text-xs text-[#777777] break-all">
                        {ag.designation} · {ag.email}{ag.city ? ` · ${ag.city}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await authFetch(`/api/admin/agents/${ag.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isVerified: !ag.isVerified }),
                          });
                          void loadDashboard();
                        }}
                        className="rounded-md border border-[#219653]/30 px-3 py-1.5 font-bold text-[#219653] hover:bg-[#219653]/8 cursor-pointer"
                      >
                        {ag.isVerified ? 'Unverify' : 'Verify'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await authFetch(`/api/admin/agents/${ag.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: ag.status === 'active' ? 'suspended' : 'active' }),
                          });
                          void loadDashboard();
                        }}
                        className="rounded-md border border-[#DC3545]/30 px-3 py-1.5 font-bold text-[#DC3545] hover:bg-[#DC3545]/8 cursor-pointer"
                      >
                        {ag.status === 'active' ? 'Suspend' : 'Restore'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. USERS & ROLES (Desktop Table + Mobile Cards + Filter & Pagination) */}
          {tab === 'users' && (
            <div className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6">
              <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative flex-1 max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search user name or email…"
                    className="w-full rounded-lg border border-[#EAEAEA] bg-[#F8F8F6] py-2 pl-9 pr-3 text-sm focus:border-[#C9A227] focus:bg-white focus:outline-none"
                  />
                </div>
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  aria-label="Filter users by role"
                  className="w-full sm:w-auto rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-sm"
                >
                  <option value="all">All Roles</option>
                  <option value="customer">Customer</option>
                  <option value="agent">Agent</option>
                  <option value="admin">Admin</option>
                  <option value="super_admin">Super Admin</option>
                </select>
              </div>

              {/* Mobile User Cards (< md) */}
              <div className="space-y-3 md:hidden">
                {pagedUsers.items.map((u) => (
                  <div key={u.id} className="rounded-xl border border-[#EAEAEA] bg-[#FAF9F7] p-4 space-y-3">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#111111] truncate">{u.fullName}</p>
                      <p className="text-xs text-[#777777] break-all">{u.email}</p>
                    </div>
                    <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#777777]">Role</span>
                        <select
                          value={u.role}
                          onChange={async (e) => {
                            const r = await authFetch(`/api/admin/users/${u.id}`, { method: 'PATCH', body: JSON.stringify({ role: e.target.value }) });
                            if (!r.ok) { const d = await r.json().catch(() => ({})); notify(d.error || 'Role update denied.', 'error'); } else { notify('Role updated.', 'success'); void loadDashboard(); }
                          }}
                          className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-white px-2.5 py-2 text-xs"
                        >
                          <option value="customer">Customer</option>
                          <option value="agent">Agent</option>
                          <option value="admin">Admin</option>
                          <option value="super_admin">Super Admin</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#777777]">Status</span>
                        <select
                          value={u.status}
                          onChange={async (e) => {
                            await authFetch(`/api/admin/users/${u.id}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) });
                            void loadDashboard();
                          }}
                          className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-white px-2.5 py-2 text-xs"
                        >
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                          <option value="suspended">Suspended</option>
                        </select>
                      </label>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table (md+) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[580px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#EAEAEA] text-[11px] uppercase tracking-wider text-[#777777]">
                      <th className="py-3 pr-3">Name & Email</th>
                      <th className="py-3 px-2">Role</th>
                      <th className="py-3 px-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA]">
                    {pagedUsers.items.map((u) => (
                      <tr key={u.id} className="hover:bg-[#F8F8F6]/80">
                        <td className="py-3.5 pr-3">
                          <p className="font-bold text-[#111111]">{u.fullName}</p>
                          <p className="text-[#777777]">{u.email}</p>
                        </td>
                        <td className="px-2">
                          <select
                            value={u.role}
                            aria-label={`Role for ${u.email}`}
                            onChange={async (e) => {
                              const r = await authFetch(`/api/admin/users/${u.id}`, { method: 'PATCH', body: JSON.stringify({ role: e.target.value }) });
                              if (!r.ok) { const d = await r.json().catch(() => ({})); notify(d.error || 'Role update denied.', 'error'); } else { notify('Role updated.', 'success'); void loadDashboard(); }
                            }}
                            className="rounded-md border border-[#EAEAEA] bg-white px-2.5 py-1.5 text-xs"
                          >
                            <option value="customer">Customer</option>
                            <option value="agent">Agent</option>
                            <option value="admin">Admin</option>
                            <option value="super_admin">Super Admin</option>
                          </select>
                        </td>
                        <td className="px-2">
                          <select
                            value={u.status}
                            aria-label={`Status for ${u.email}`}
                            onChange={async (e) => {
                              await authFetch(`/api/admin/users/${u.id}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) });
                              void loadDashboard();
                            }}
                            className="rounded-md border border-[#EAEAEA] bg-white px-2.5 py-1.5 text-xs"
                          >
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                            <option value="suspended">Suspended</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <AdminPagination
                page={pagedUsers.page}
                totalPages={pagedUsers.totalPages}
                totalItems={pagedUsers.totalItems}
                startIndex={pagedUsers.startIndex}
                endIndex={pagedUsers.endIndex}
                label="users"
                onPageChange={setUserPage}
              />
            </div>
          )}

          {/* 9. INQUIRIES */}
          {tab === 'inquiries' && (
            <div className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold text-[#111111]">All Inquiries</h2>
                <select
                  value={inquiryFilter}
                  onChange={(e) => setInquiryFilter(e.target.value)}
                  aria-label="Filter inquiries by status"
                  className="rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-xs font-semibold"
                >
                  <option value="all">All Statuses</option>
                  <option value="new">New</option>
                  <option value="in_progress">In Progress</option>
                  <option value="responded">Responded</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
              {pagedInquiries.items.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#777777]">No inquiries match your filter.</p>
              ) : (
                <div className="divide-y divide-[#EAEAEA]">
                  {pagedInquiries.items.map((inq) => (
                    <div key={inq.id} className="py-4 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#111111] break-words">
                            {inq.name} <span className="font-normal text-[#777777] break-all">· {inq.email}</span>
                          </p>
                          <p className="text-xs text-[#8C6D11]">{inq.subject || inq.propertyTitle}</p>
                        </div>
                        <select
                          value={inq.status}
                          aria-label={`Status for inquiry from ${inq.name}`}
                          onChange={async (e) => {
                            await authFetch(`/api/admin/inquiries/${inq.id}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) });
                            void loadDashboard();
                          }}
                          className="w-full sm:w-auto rounded-lg border border-[#EAEAEA] bg-white px-2.5 py-1.5 text-xs"
                        >
                          <option value="new">New</option>
                          <option value="in_progress">In Progress</option>
                          <option value="responded">Responded</option>
                          <option value="closed">Closed</option>
                        </select>
                      </div>
                      <p className="text-sm leading-relaxed text-[#252525] break-words">{inq.message}</p>
                    </div>
                  ))}
                </div>
              )}
              <AdminPagination
                page={pagedInquiries.page}
                totalPages={pagedInquiries.totalPages}
                totalItems={pagedInquiries.totalItems}
                startIndex={pagedInquiries.startIndex}
                endIndex={pagedInquiries.endIndex}
                label="inquiries"
                onPageChange={setInquiryPage}
              />
            </div>
          )}

          {/* 10. REVIEWS */}
          {tab === 'reviews' && (
            <div className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6 space-y-3">
              <h2 className="text-lg font-extrabold text-[#111111]">Review Moderation</h2>
              {reviews.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#777777]">No reviews submitted yet.</p>
              ) : (
                reviews.map((r) => (
                  <div key={r.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EAEAEA] py-3.5 text-sm">
                    <div className="min-w-0">
                      <p className="font-bold text-[#111111] break-words">{r.authorName} · {r.rating}/5 · {r.propertyTitle}</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#777777] break-words">{r.comment}</p>
                    </div>
                    <select
                      value={r.status}
                      onChange={async (e) => {
                        await authFetch(`/api/admin/reviews/${r.id}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) });
                        void loadDashboard();
                      }}
                      className="w-full sm:w-auto shrink-0 rounded-lg border border-[#EAEAEA] bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="approved">Approved</option>
                      <option value="pending">Pending</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 11. TESTIMONIALS */}
          {tab === 'testimonials' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  const r = await authFetch('/api/admin/testimonials', { method: 'POST', body: JSON.stringify(newTest) });
                  if (r.ok) {
                    setNewTest({ authorName: '', roleTitle: '', organization: '', quote: '', rating: 5 });
                    notify('Testimonial added.', 'success');
                    void loadDashboard();
                  }
                }}
                className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Author Name *</span><input type="text" required value={newTest.authorName} onChange={(e) => setNewTest({ ...newTest, authorName: e.target.value })} placeholder="Client name" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Role / Title *</span><input type="text" required value={newTest.roleTitle} onChange={(e) => setNewTest({ ...newTest, roleTitle: e.target.value })} placeholder="Buyer / Investor" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Organization</span><input type="text" value={newTest.organization} onChange={(e) => setNewTest({ ...newTest, organization: e.target.value })} placeholder="Optional label" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                </div>
                <label className="block">
                  <span className="text-xs font-semibold text-[#111111]">Quote *</span>
                  <textarea rows={2} required minLength={10} value={newTest.quote} onChange={(e) => setNewTest({ ...newTest, quote: e.target.value })} placeholder="Customer feedback quote…" className="mt-1 w-full rounded-lg border border-[#EAEAEA] p-3 text-sm" />
                </label>
                <button type="submit" className="w-full sm:w-auto rounded-lg bg-[#111111] px-5 py-2.5 text-xs font-bold text-[#E4C76B] hover:bg-[#252525] cursor-pointer">
                  Add Testimonial
                </button>
              </form>
              <div className="rounded-xl border border-[#EAEAEA] bg-white divide-y divide-[#EAEAEA]">
                {testimonials.map((t) => (
                  <div key={t.id} className="flex items-start justify-between gap-4 p-4 text-sm">
                    <div className="min-w-0">
                      <p className="font-bold text-[#111111]">{t.authorName} · {t.roleTitle}</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#777777] break-words">“{t.quote}”</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete testimonial from ${t.authorName}`}
                      onClick={() => setPendingDelete({ kind: 'testimonial', id: t.id, label: `testimonial from ${t.authorName}` })}
                      className="rounded-md p-2 text-[#DC3545] hover:bg-[#DC3545]/8 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 12. BLOG POSTS */}
          {tab === 'blog' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  const r = await authFetch('/api/admin/blog', { method: 'POST', body: JSON.stringify(newPost) });
                  if (r.ok) {
                    setNewPost({ title: '', excerpt: '', content: '', authorName: 'Editorial Desk', category: 'Market Notes', status: 'published' });
                    notify('Article published.', 'success');
                    void loadDashboard();
                  }
                }}
                className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6 space-y-3"
              >
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Article Headline *</span><input type="text" required value={newPost.title} onChange={(e) => setNewPost({ ...newPost, title: e.target.value })} placeholder="Market guide title" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Short Summary Excerpt *</span><input type="text" required minLength={10} value={newPost.excerpt} onChange={(e) => setNewPost({ ...newPost, excerpt: e.target.value })} placeholder="One-sentence summary…" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Full Article Content *</span><textarea rows={4} required minLength={20} value={newPost.content} onChange={(e) => setNewPost({ ...newPost, content: e.target.value })} placeholder="Write the full article…" className="mt-1 w-full rounded-lg border border-[#EAEAEA] p-3 text-sm" /></label>
                <button type="submit" className="w-full sm:w-auto rounded-lg bg-[#111111] px-5 py-2.5 text-xs font-bold text-[#E4C76B] hover:bg-[#252525] cursor-pointer">
                  Publish Article
                </button>
              </form>
              <div className="rounded-xl border border-[#EAEAEA] bg-white divide-y divide-[#EAEAEA]">
                {posts.map((post) => (
                  <div key={post.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#111111] break-words">{post.title}</p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-[#777777]">
                        <span>{post.category}</span>
                        <StatusBadge value={post.status} />
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete post ${post.title}`}
                      onClick={() => setPendingDelete({ kind: 'blog', id: post.id, label: post.title })}
                      className="rounded-md p-2 text-[#DC3545] hover:bg-[#DC3545]/8 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 13. BROADCAST NOTIFICATIONS */}
          {tab === 'notifications' && (
            <form
              onSubmit={async (e: FormEvent) => {
                e.preventDefault();
                const r = await authFetch('/api/admin/notifications/broadcast', { method: 'POST', body: JSON.stringify(broadcast) });
                if (r.ok) {
                  const d = await r.json();
                  notify(`Sent notification to ${d.sent} user(s).`, 'success');
                  setBroadcast({ title: '', message: '', type: 'info' });
                } else {
                  notify('Unable to send broadcast.', 'error');
                }
              }}
              className="w-full max-w-2xl rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6 space-y-4"
            >
              <div>
                <h2 className="text-lg font-extrabold text-[#111111]">Broadcast Notification</h2>
                <p className="text-xs text-[#777777] mt-0.5">Send an announcement to all registered platform accounts.</p>
              </div>
              <label className="block">
                <span className="text-xs font-semibold text-[#111111]">Notification Title *</span>
                <input type="text" required value={broadcast.title} onChange={(e) => setBroadcast({ ...broadcast, title: e.target.value })} placeholder="Scheduled maintenance or new release" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-[#111111]">Announcement Message *</span>
                <textarea rows={4} required value={broadcast.message} onChange={(e) => setBroadcast({ ...broadcast, message: e.target.value })} placeholder="Write your message…" className="mt-1 w-full rounded-lg border border-[#EAEAEA] p-3 text-sm" />
              </label>
              <button type="submit" className="w-full sm:w-auto rounded-lg bg-[#C9A227] px-5 py-2.5 text-sm font-bold text-[#111111] hover:bg-[#E4C76B] cursor-pointer">
                Send to All Users
              </button>
            </form>
          )}

          {/* 14. COMPANY PROFILE & WEBSITE SETTINGS (CMS) */}
          {tab === 'cms' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAEAEA] pb-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#111111]">Company Profile & Business Settings</h2>
                    <p className="text-xs text-[#777777] mt-0.5">
                      Leave unverified contact fields blank to display them as awaiting confirmation.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 rounded-lg border border-[#EAEAEA] bg-[#111111] px-3 py-2">
                    <SafeImage
                      src={brandForm.logoUrl || '/assets/ca-logo-monogram.png'}
                      alt="Active logo preview"
                      className="h-8 w-auto object-contain"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Official Company Name</span><input type="text" value={brandForm.siteName} onChange={(e) => setBrandForm({ ...brandForm, siteName: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Logo Asset URL</span><input type="text" value={brandForm.logoUrl} onChange={(e) => setBrandForm({ ...brandForm, logoUrl: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block sm:col-span-2"><span className="text-xs font-semibold text-[#111111]">Tagline</span><input type="text" value={brandForm.tagline} onChange={(e) => setBrandForm({ ...brandForm, tagline: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block sm:col-span-2"><span className="text-xs font-semibold text-[#111111]">Registered Business Address</span><input type="text" value={brandForm.officeAddress} onChange={(e) => setBrandForm({ ...brandForm, officeAddress: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">City</span><input type="text" value={brandForm.city} onChange={(e) => setBrandForm({ ...brandForm, city: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Country</span><input type="text" value={brandForm.country} onChange={(e) => setBrandForm({ ...brandForm, country: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Latitude</span><input type="text" value={brandForm.latitude} onChange={(e) => setBrandForm({ ...brandForm, latitude: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm font-mono" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Longitude</span><input type="text" value={brandForm.longitude} onChange={(e) => setBrandForm({ ...brandForm, longitude: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm font-mono" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Official Phone</span><input type="text" value={brandForm.contactPhone} onChange={(e) => setBrandForm({ ...brandForm, contactPhone: e.target.value })} placeholder="Leave blank if unconfirmed" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Official Email</span><input type="email" value={brandForm.contactEmail} onChange={(e) => setBrandForm({ ...brandForm, contactEmail: e.target.value })} placeholder="Leave blank if unconfirmed" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Website URL</span><input type="url" value={brandForm.websiteUrl} onChange={(e) => setBrandForm({ ...brandForm, websiteUrl: e.target.value })} placeholder="https://…" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Google Business Profile URL</span><input type="url" value={brandForm.googleBusinessProfileUrl} onChange={(e) => setBrandForm({ ...brandForm, googleBusinessProfileUrl: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block sm:col-span-2"><span className="text-xs font-semibold text-[#111111]">Business Hours</span><input type="text" value={brandForm.businessHours} onChange={(e) => setBrandForm({ ...brandForm, businessHours: e.target.value })} placeholder="Leave blank if unconfirmed" className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">LinkedIn URL</span><input type="url" value={brandForm.linkedin} onChange={(e) => setBrandForm({ ...brandForm, linkedin: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Instagram URL</span><input type="url" value={brandForm.instagram} onChange={(e) => setBrandForm({ ...brandForm, instagram: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Facebook URL</span><input type="url" value={brandForm.facebook} onChange={(e) => setBrandForm({ ...brandForm, facebook: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">YouTube URL</span><input type="url" value={brandForm.youtube} onChange={(e) => setBrandForm({ ...brandForm, youtube: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    void saveCmsKey('brand', {
                      siteName: brandForm.siteName,
                      logoUrl: brandForm.logoUrl,
                      tagline: brandForm.tagline,
                      contactEmail: brandForm.contactEmail,
                      contactPhone: brandForm.contactPhone,
                      officeAddress: brandForm.officeAddress,
                      city: brandForm.city,
                      country: brandForm.country,
                      websiteUrl: brandForm.websiteUrl,
                      googleBusinessProfileUrl: brandForm.googleBusinessProfileUrl,
                      businessHours: brandForm.businessHours,
                      latitude: Number(brandForm.latitude) || 38.71937,
                      longitude: Number(brandForm.longitude) || -9.14415,
                      socialLinks: {
                        linkedin: brandForm.linkedin,
                        instagram: brandForm.instagram,
                        facebook: brandForm.facebook,
                        youtube: brandForm.youtube,
                      },
                    })
                  }
                  className="w-full sm:w-auto rounded-lg bg-[#C9A227] px-5 py-2.5 text-xs font-bold text-[#111111] hover:bg-[#E4C76B] cursor-pointer"
                >
                  Save Company Profile
                </button>
              </div>

              <div className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6 space-y-4">
                <h2 className="text-lg font-extrabold text-[#111111]">Homepage Hero Content</h2>
                {heroForm.heroImageUrl && (
                  <div className="h-36 sm:h-44 w-full overflow-hidden rounded-lg border border-[#EAEAEA] bg-[#111111]">
                    <SafeImage src={heroForm.heroImageUrl} alt="Hero slide preview" className="h-full w-full object-cover" />
                  </div>
                )}
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Hero Headline</span><input type="text" value={heroForm.headline} onChange={(e) => setHeroForm({ ...heroForm, headline: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Supporting Copy</span><textarea rows={2} value={heroForm.subheadline} onChange={(e) => setHeroForm({ ...heroForm, subheadline: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] p-3 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Custom Featured Hero Image URL</span><input type="text" value={heroForm.heroImageUrl} onChange={(e) => setHeroForm({ ...heroForm, heroImageUrl: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <button type="button" onClick={() => void saveCmsKey('hero', heroForm)} className="w-full sm:w-auto rounded-lg bg-[#111111] px-5 py-2.5 text-xs font-bold text-[#E4C76B] hover:bg-[#252525] cursor-pointer">
                  Save Hero Content
                </button>
              </div>

              <div className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6 space-y-4">
                <h2 className="text-lg font-extrabold text-[#111111]">About Us Content</h2>
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Company Introduction</span><textarea rows={3} value={aboutForm.intro} onChange={(e) => setAboutForm({ ...aboutForm, intro: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] p-3 text-sm" /></label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Our Mission</span><textarea rows={2} value={aboutForm.mission} onChange={(e) => setAboutForm({ ...aboutForm, mission: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] p-3 text-sm" /></label>
                  <label className="block"><span className="text-xs font-semibold text-[#111111]">Our Vision</span><textarea rows={2} value={aboutForm.vision} onChange={(e) => setAboutForm({ ...aboutForm, vision: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] p-3 text-sm" /></label>
                </div>
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Services Summary</span><textarea rows={2} value={aboutForm.servicesNote} onChange={(e) => setAboutForm({ ...aboutForm, servicesNote: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] p-3 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Our Commitment</span><textarea rows={2} value={aboutForm.commitment} onChange={(e) => setAboutForm({ ...aboutForm, commitment: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] p-3 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Transparency / Demonstration Notice</span><textarea rows={2} value={aboutForm.notice} onChange={(e) => setAboutForm({ ...aboutForm, notice: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] p-3 text-sm" /></label>
                <button type="button" onClick={() => void saveCmsKey('about', aboutForm)} className="w-full sm:w-auto rounded-lg bg-[#111111] px-5 py-2.5 text-xs font-bold text-[#E4C76B] hover:bg-[#252525] cursor-pointer">
                  Save About Content
                </button>
              </div>

              <div className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6 space-y-4">
                <h2 className="text-lg font-extrabold text-[#111111]">SEO Settings</h2>
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Default Browser & SEO Title</span><input type="text" value={seoForm.metaTitle} onChange={(e) => setSeoForm({ ...seoForm, metaTitle: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold text-[#111111]">Default Meta Description</span><textarea rows={2} value={seoForm.metaDescription} onChange={(e) => setSeoForm({ ...seoForm, metaDescription: e.target.value })} className="mt-1 w-full rounded-lg border border-[#EAEAEA] p-3 text-sm" /></label>
                <button type="button" onClick={() => void saveCmsKey('seo', seoForm)} className="w-full sm:w-auto rounded-lg bg-[#111111] px-5 py-2.5 text-xs font-bold text-[#E4C76B] hover:bg-[#252525] cursor-pointer">
                  Save SEO Settings
                </button>
              </div>
            </div>
          )}

          {/* 15. AUDIT LOGS (Desktop Table + Mobile Cards + Search & Pagination) */}
          {tab === 'audit' && (
            <div className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-6">
              <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-lg font-extrabold text-[#111111]">Audit Logs</h2>
                <div className="relative w-full sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
                  <input
                    type="search"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Filter actor, action, entity…"
                    className="w-full rounded-lg border border-[#EAEAEA] bg-[#F8F8F6] py-2 pl-9 pr-3 text-xs focus:border-[#C9A227] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {pagedAuditLogs.items.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#777777]">No audit records found.</p>
              ) : (
                <>
                  <div className="space-y-2.5 md:hidden">
                    {pagedAuditLogs.items.map((l) => (
                      <div key={l.id} className="rounded-lg border border-[#EAEAEA] bg-[#FAF9F7] p-3.5 text-xs space-y-1 font-mono">
                        <p className="font-bold text-[#111111]">{l.action}</p>
                        <p className="text-[#555555] break-all">{l.actorEmail || 'system'}</p>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#777777]">
                          <span>{l.entityType} #{l.entityId}</span>
                          <span className="tabular-nums">{new Date(l.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full min-w-[600px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#EAEAEA] text-[11px] uppercase tracking-wider text-[#777777]">
                          <th className="py-3 pr-3">Timestamp</th>
                          <th className="py-3 px-2">Actor</th>
                          <th className="py-3 px-2">Action</th>
                          <th className="py-3 pl-2">Entity</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAEAEA] font-mono">
                        {pagedAuditLogs.items.map((l) => (
                          <tr key={l.id} className="transition-colors hover:bg-[#F8F8F6]/80">
                            <td className="py-3 pr-3 tabular-nums whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                            <td className="px-2 break-all">{l.actorEmail || 'system'}</td>
                            <td className="px-2 font-bold text-[#111111]">{l.action}</td>
                            <td className="pl-2 whitespace-nowrap">{l.entityType} #{l.entityId}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              <AdminPagination
                page={pagedAuditLogs.page}
                totalPages={pagedAuditLogs.totalPages}
                totalItems={pagedAuditLogs.totalItems}
                startIndex={pagedAuditLogs.startIndex}
                endIndex={pagedAuditLogs.endIndex}
                label="audit entries"
                onPageChange={setAuditPage}
              />
            </div>
          )}
        </div>
      </AdminShell>

      {/* Sign Out Confirmation Modal */}
      <ConfirmDialog
        open={signOutConfirmOpen}
        title="Sign out of Admin Console?"
        description="You will be signed out of your administrator session and redirected to the sign-in screen."
        confirmLabel="Sign Out"
        tone="gold"
        onConfirm={() => void handleConfirmSignOut()}
        onCancel={() => setSignOutConfirmOpen(false)}
      />

      {/* Destructive Delete Confirmation Modal */}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={`Delete ${pendingDelete?.kind ?? 'record'}?`}
        description={`Are you sure you want to permanently remove "${pendingDelete?.label ?? ''}"? This action cannot be undone.`}
        confirmLabel="Delete Permanently"
        tone="danger"
        loading={deleting}
        onConfirm={() => void executePendingDelete()}
        onCancel={() => !deleting && setPendingDelete(null)}
      />
    </>
    </LocalizedContent>
  );
}
