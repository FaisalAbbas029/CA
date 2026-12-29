import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  Bath,
  BedDouble,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Layers,
  MapPin,
  Maximize2,
  MessageCircle,
  Phone,
  Share2,
  ShieldCheck,
  Star,
  Utensils,
  X,
} from 'lucide-react';
import { LocationMap } from '../components/LocationMap';
import { Reveal } from '../components/Motion';
import { MortgageCalculator } from '../components/MortgageCalculator';
import { PropertyCard } from '../components/PropertyCard';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { authFetch, optionalAuthFetch } from '../lib/firebase';
import type { PropertySummary, ReviewItem } from '../types';
import {
  buildWhatsAppUrl,
  formatArea,
  formatCurrency,
  getInitials,
  statusLabel,
} from '../utils/propertyMath';
import { useSeoMeta } from '../utils/seo';

export function PropertyDetailPage() {
  const { idOrSlug } = useParams();
  const { user, notify, toggleFavorite, toggleCompare } = useAuth();

  const [property, setProperty] = useState<PropertySummary | null>(null);
  const [similar, setSimilar] = useState<PropertySummary[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [heartPulse, setHeartPulse] = useState(false);

  // Inquiry form
  const [inqName, setInqName] = useState('');
  const [inqEmail, setInqEmail] = useState('');
  const [inqPhone, setInqPhone] = useState('');
  const [inqMsg, setInqMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [inqSent, setInqSent] = useState(false);

  // Review form
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);

  useSeoMeta({
    title: property ? property.title : 'Property Listing',
    description: property
      ? `${property.title} — ${formatCurrency(property.price, property.currency)} · ${property.bedrooms} bed, ${property.bathrooms} bath · ${property.locationCity || property.address}`
      : 'View full property specifications, photography, amenities, and inquiry options.',
    image: property?.coverImage || property?.images?.[0]?.url || null,
    jsonLd: property
      ? {
          '@context': 'https://schema.org',
          '@type': 'RealEstateListing',
          name: property.title,
          description: property.description?.slice(0, 300),
          url: typeof window !== 'undefined' ? window.location.href : undefined,
          image: property.coverImage || property.images?.[0]?.url || undefined,
          offers: {
            '@type': 'Offer',
            price: Number(property.price),
            priceCurrency: property.currency || 'USD',
            availability: property.status === 'active' ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          },
          numberOfBedrooms: property.bedrooms,
          numberOfBathroomsTotal: property.bathrooms,
          floorSize: {
            '@type': 'QuantitativeValue',
            value: Number(property.area),
            unitText: property.areaUnit || 'sq ft',
          },
          address: {
            '@type': 'PostalAddress',
            streetAddress: property.address || undefined,
            addressLocality: property.locationCity || undefined,
            addressCountry: property.locationCountry || undefined,
          },
        }
      : null,
  });

  useEffect(() => {
    if (user) {
      setInqName((prev) => prev || user.fullName);
      setInqEmail((prev) => prev || user.email);
      setInqPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      setActiveIdx(0);
      setInqSent(false);
      try {
        const res = await optionalAuthFetch(`/api/properties/${idOrSlug}`);
        if (!res.ok) throw new Error(res.status === 404 ? 'Property not found.' : 'Unable to load listing.');
        const data = await res.json();
        if (!active) return;
        setProperty(data.property);
        setSimilar(data.similar || []);
        setReviews(data.reviews || []);
        setInqMsg(`Hello, I would like more information about ${data.property.title} (${data.property.referenceCode}).`);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load listing.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [idOrSlug]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const imgCount = property?.images?.length || (property?.coverImage ? 1 : 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      else if (e.key === 'ArrowRight' && imgCount > 1) setActiveIdx((i) => (i + 1) % imgCount);
      else if (e.key === 'ArrowLeft' && imgCount > 1) setActiveIdx((i) => (i - 1 + imgCount) % imgCount);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [lightboxOpen, property]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
        <div className="h-8 w-48 rounded skeleton-shimmer" />
        <div className="h-[440px] rounded-lg skeleton-shimmer border border-[#EAEAEA]" />
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#111111]">{error || 'Property not found'}</h1>
        <Link
          to="/properties"
          className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#111111] px-4 py-2 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Properties
        </Link>
      </div>
    );
  }

  const gallery =
    property.images && property.images.length > 0
      ? property.images
      : property.coverImage
        ? [{ id: 0, url: property.coverImage, caption: property.title, isCover: true, sortOrder: 0 }]
        : [];

  const currentImage = gallery[activeIdx] ?? null;
  const waUrl = buildWhatsAppUrl(
    property.agentWhatsapp || property.contactPhone,
    `Hello, I am interested in ${property.title} (Ref: ${property.referenceCode}).`,
  );

  const handleInquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (property.isDemo) {
      notify('Inquiries are disabled for demonstration listings.', 'info');
      return;
    }
    setSubmitting(true);
    try {
      const res = await optionalAuthFetch('/api/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          propertyId: property.id,
          agentId: property.agentId,
          inquiryType: 'property',
          name: inqName,
          email: inqEmail,
          phone: inqPhone,
          subject: `Inquiry: ${property.title} (${property.referenceCode})`,
          message: inqMsg,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || 'Please check your inquiry form details.', 'error');
        return;
      }
      setInqSent(true);
      notify('Your inquiry has been submitted.', 'success');
    } catch {
      notify('Unable to submit inquiry right now.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (e: FormEvent) => {
    e.preventDefault();
    if (property.isDemo) {
      notify('Reviews are disabled for demonstration listings.', 'info');
      return;
    }
    if (!user) {
      notify('Please sign in to submit a review.', 'info');
      return;
    }
    setRevSubmitting(true);
    try {
      const res = await authFetch(`/api/properties/${property.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating: revRating, comment: revComment }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || 'Unable to post review.', 'error');
        return;
      }
      setReviews((prev) => [data.review, ...prev]);
      setRevComment('');
      notify('Review published.', 'success');
    } catch {
      notify('Unable to post review.', 'error');
    } finally {
      setRevSubmitting(false);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      notify('Property link copied to clipboard.', 'success');
    } catch {
      notify('Unable to copy link.', 'error');
    }
  };

  const handleFav = async () => {
    if (property.isDemo) return;
    setHeartPulse(true);
    window.setTimeout(() => setHeartPulse(false), 380);
    const next = await toggleFavorite(property.id, Boolean(property.isFavorited));
    if (next !== null) setProperty({ ...property, isFavorited: next });
  };

  const handleCmp = async () => {
    if (property.isDemo) return;
    const next = await toggleCompare(property.id, Boolean(property.isCompared));
    if (next !== null) setProperty({ ...property, isCompared: next });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {property.isDemo && (
        <div className="mb-5 rounded-md border border-[#C9A227]/40 bg-[#F8F8F6] px-4 py-3 text-sm text-[#111111]" role="note">
          <span className="font-bold text-[#8C6D11]">Demonstration listing.</span>{' '}
          This fictional property is not verified or available inventory. Inquiries, reviews, favorites, and comparisons are disabled.
        </div>
      )}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/properties"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#777777] hover:text-[#111111]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Listings
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#F8F8F6] cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" /> Share
          </button>
          <button
            type="button"
            onClick={handleCmp}
            disabled={property.isDemo}
            title={property.isDemo ? 'Comparison is disabled for demo listings.' : undefined}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              property.isCompared
                ? 'border-[#111111] bg-[#111111] text-white'
                : 'border-[#EAEAEA] bg-[#FFFFFF] text-[#111111] hover:bg-[#F8F8F6]'
            } ${property.isDemo ? 'cursor-not-allowed opacity-50' : ''}`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" /> {property.isCompared ? 'Comparing' : 'Compare'}
          </button>
          <button
            type="button"
            onClick={handleFav}
            disabled={property.isDemo}
            title={property.isDemo ? 'Favorites are disabled for demo listings.' : undefined}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              property.isFavorited
                ? 'border-[#C9A227] bg-[#C9A227]/12 text-[#8C6D11]'
                : 'border-[#EAEAEA] bg-[#FFFFFF] text-[#111111] hover:bg-[#F8F8F6]'
            } ${property.isDemo ? 'cursor-not-allowed opacity-50' : ''}`}
          >
            <Heart className={`h-3.5 w-3.5 ${property.isFavorited ? 'fill-[#C9A227] text-[#C9A227]' : ''} ${heartPulse ? 'anim-heart-pop' : ''}`} />
            {property.isFavorited ? 'Saved' : 'Save'}
          </button>
        </div>
      </div>

      {/* Header Summary */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAEA] pb-6 md:flex-row md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#777777]">
            <span className="font-semibold text-[#111111]">{statusLabel(property.listingType)}</span>
            <span aria-hidden="true">·</span>
            <span>{property.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Ref: {property.referenceCode}</span>
            {property.isVerified && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#219653]">
                  <ShieldCheck className="h-3.5 w-3.5" /> Verified Listing
                </span>
              </>
            )}
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111111]">
            {property.title}
          </h1>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[#777777]">
            <MapPin className="h-4 w-4 shrink-0 text-[#C9A227]" />
            <span>{property.address}</span>
          </p>
        </div>

        <div className="md:text-right">
          <p className="text-3xl font-extrabold text-[#111111] tabular-nums">
            {formatCurrency(property.price, property.currency)}
            {property.listingType === 'rent' && (
              <span className="text-sm font-medium text-[#777777]"> / month</span>
            )}
          </p>
          <p className="mt-1 text-xs text-[#777777] tabular-nums">
            {formatArea(property.area, property.areaUnit)} · Status: {statusLabel(property.status)}
          </p>
        </div>
      </div>

      {/* Main Layout */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column */}
        <div className="space-y-8 lg:col-span-8">
          {/* Gallery */}
          <div className="overflow-hidden rounded-lg border border-[#EAEAEA] bg-[#FFFFFF]">
            <div className="group relative aspect-[16/10] bg-[#111111] overflow-hidden">
              <button
                type="button"
                onClick={() => gallery.length > 0 && setLightboxOpen(true)}
                aria-label="Open full-screen photo gallery"
                className="block h-full w-full cursor-zoom-in"
              >
                <SafeImage
                  key={currentImage?.url || activeIdx}
                  src={currentImage?.url}
                  alt={currentImage?.caption || property.title}
                  loading="eager"
                  className="anim-fade-in h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
              </button>
              {gallery.length > 0 && (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-md bg-[#111111]/75 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm opacity-90 hover:opacity-100 hover:bg-[#111111] transition-all cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5 text-[#E4C76B]" />
                  <span className="tabular-nums">{activeIdx + 1} / {gallery.length}</span>
                </button>
              )}
              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() => setActiveIdx((i) => (i - 1 + gallery.length) % gallery.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-[#111111]/75 text-white backdrop-blur-sm hover:bg-[#C9A227] hover:text-[#111111] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() => setActiveIdx((i) => (i + 1) % gallery.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-[#111111]/75 text-white backdrop-blur-sm hover:bg-[#C9A227] hover:text-[#111111] transition-colors cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
              {currentImage?.caption && (
                <p className="pointer-events-none absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] truncate rounded-sm bg-[#111111]/80 px-2.5 py-1 text-xs text-white backdrop-blur-sm">
                  {currentImage.caption}
                </p>
              )}
            </div>
            {gallery.length > 1 && (
              <div className="flex gap-2 overflow-x-auto p-3 border-t border-[#EAEAEA]">
                {gallery.map((img, idx) => (
                  <button
                    key={img.id || idx}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    aria-label={`Show gallery image ${idx + 1}`}
                    className={`h-16 w-24 shrink-0 overflow-hidden rounded border-2 transition-all duration-200 cursor-pointer ${
                      idx === activeIdx ? 'border-[#C9A227] scale-[1.02]' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <SafeImage src={img.url} alt={img.caption || `Image ${idx + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Specifications */}
          <Reveal>
            <section className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6">
              <h2 className="text-lg font-bold text-[#111111]">Property Specifications</h2>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { icon: BedDouble, label: 'Bedrooms', value: property.bedrooms },
                  { icon: Bath, label: 'Bathrooms', value: property.bathrooms },
                  { icon: Utensils, label: 'Kitchens', value: property.kitchens },
                  { icon: Layers, label: 'Floors', value: property.floors },
                  { icon: Maximize2, label: 'Total Area', value: formatArea(property.area, property.areaUnit) },
                  { icon: Calendar, label: 'Built Year', value: property.constructionYear || '—' },
                  { icon: ShieldCheck, label: 'Furnishing', value: statusLabel(property.furnishingStatus) },
                  { icon: MapPin, label: 'Category', value: property.categoryName || 'Property' },
                ].map((spec) => (
                  <div
                    key={spec.label}
                    className="group rounded-md border border-transparent bg-[#F8F8F6] p-3.5 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-[#C9A227]/35 hover:shadow-sm"
                  >
                    <div className="flex items-center gap-1.5 text-xs text-[#777777]">
                      <spec.icon className="h-3.5 w-3.5 text-[#8C6D11] transition-transform duration-300 group-hover:scale-110" /> {spec.label}
                    </div>
                    <p className="mt-1 text-sm font-bold text-[#111111] tabular-nums">{spec.value}</p>
                  </div>
                ))}
              </div>
            </section>
          </Reveal>

          {/* Description */}
          <Reveal>
            <section className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6">
              <h2 className="text-lg font-bold text-[#111111]">Overview & Description</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#111111]">
                {property.description}
              </p>
            </section>
          </Reveal>

          {/* Amenities */}
          {property.amenities && property.amenities.length > 0 && (
            <Reveal>
              <section className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6">
                <h2 className="text-lg font-bold text-[#111111]">Available Amenities</h2>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {property.amenities.map((am) => (
                    <div key={am.id} className="flex items-center gap-2 text-sm text-[#111111]">
                      <Check className="h-4 w-4 shrink-0 text-[#219653]" />
                      <span>{am.name}</span>
                    </div>
                  ))}
                </div>
              </section>
            </Reveal>
          )}

          {/* Location Map */}
          <Reveal>
            <section>
              <h2 className="mb-3 text-lg font-bold text-[#111111]">Location & Neighborhood</h2>
              <LocationMap
                address={property.address}
                city={property.locationCity}
                latitude={property.latitude}
                longitude={property.longitude}
                title={property.title}
              />
            </section>
          </Reveal>

          {/* Mortgage Calculator */}
          {property.listingType !== 'rent' && (
            <Reveal>
              <MortgageCalculator initialPrice={Number(property.price)} currency={property.currency} />
            </Reveal>
          )}

          {/* Reviews */}
          <section className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6">
            <h2 className="text-lg font-bold text-[#111111]">Property Reviews ({reviews.length})</h2>
            <div className="mt-4 space-y-4">
              {reviews.length === 0 ? (
                <p className="text-sm text-[#777777]">No reviews yet. Be the first to share feedback.</p>
              ) : (
                reviews.map((r) => (
                  <div key={r.id} className="border-b border-[#EAEAEA] pb-4 last:border-b-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold text-[#111111]">{r.authorName}</p>
                      <div className="flex items-center gap-0.5 text-[#C9A227]">
                        {Array.from({ length: r.rating }).map((_, i) => (
                          <Star key={i} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </div>
                    </div>
                    <p className="mt-1.5 text-sm text-[#111111]">{r.comment}</p>
                  </div>
                ))
              )}
            </div>

            {user && !property.isDemo && (
              <form onSubmit={handleReview} className="mt-6 border-t border-[#EAEAEA] pt-5 space-y-3">
                <h3 className="text-sm font-bold text-[#111111]">Leave a Review</h3>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-[#777777]" htmlFor="rev-rating">Rating</label>
                  <select
                    id="rev-rating"
                    value={revRating}
                    onChange={(e) => setRevRating(Number(e.target.value))}
                    className="rounded-md border border-[#EAEAEA] px-2.5 py-1 text-xs"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>{n} Stars</option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={3}
                  required
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  placeholder="Share your impression of the property or documentation..."
                  className="w-full rounded-md border border-[#EAEAEA] p-3 text-sm focus:border-[#252525] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={revSubmitting}
                  className="rounded-md bg-[#111111] px-4 py-2 text-xs font-semibold text-white hover:bg-[#252525] disabled:opacity-50 cursor-pointer"
                >
                  {revSubmitting ? 'Posting...' : 'Post Review'}
                </button>
              </form>
            )}
          </section>
        </div>

        {/* Right Sticky Contact & Inquiry Column */}
        <aside className="lg:col-span-4">
          <div className="sticky top-24 space-y-5">
            <div className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6">
              <div className="flex items-center gap-3.5 border-b border-[#EAEAEA] pb-5">
                {property.agentAvatar ? (
                  <SafeImage
                    src={property.agentAvatar}
                    alt={property.agentName || 'Property Advisor'}
                    className="h-14 w-14 shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-[#111111] text-base font-bold text-[#E4C76B]">
                    {getInitials(property.agentName || 'CA')}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#111111] truncate">
                    {property.isDemo
                      ? 'Demonstration listing'
                      : property.agentName || property.contactName || 'CHAUDHAR AZHAR UNIPESSOAL LDA'}
                  </p>
                  <p className="text-xs text-[#777777] truncate">
                    {property.isDemo ? 'No advisor assigned' : property.agentDesignation || 'Listing Advisor'}
                  </p>
                  {property.agentVerified && (
                    <p className="mt-0.5 text-xs font-medium text-[#219653]">Verified Advisor</p>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2.5">
                {(property.agentPhone || property.contactPhone) && (
                  <a
                    href={`tel:${(property.agentPhone || property.contactPhone || '').replace(/[^\d+]/g, '')}`}
                    className="inline-flex flex-1 min-w-[120px] items-center justify-center gap-1.5 rounded-md border border-[#111111] px-3 py-2 text-xs font-semibold text-[#111111] hover:bg-[#F8F8F6] whitespace-nowrap"
                  >
                    <Phone className="h-3.5 w-3.5" /> Call Agent
                  </a>
                )}
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 min-w-[120px] items-center justify-center gap-1.5 rounded-md bg-[#219653] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1B7E45] whitespace-nowrap"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                  </a>
                )}
              </div>

              <div className="mt-6">
                <h2 className="text-base font-bold text-[#111111]">Send Property Inquiry</h2>
                {property.isDemo ? (
                  <p className="mt-3 rounded-md border border-[#EAEAEA] bg-[#F8F8F6] p-4 text-sm text-[#777777]">
                    Inquiries are disabled for fictional demonstration listings.
                  </p>
                ) : inqSent ? (
                  <div className="anim-fade-up mt-3 rounded-md border border-[#219653]/30 bg-[#219653]/5 p-4 text-sm text-[#111111]">
                    Thank you! Your inquiry has been saved and routed to the advisor.
                    <button
                      type="button"
                      onClick={() => setInqSent(false)}
                      className="mt-2 block text-xs font-semibold text-[#8C6D11] hover:text-[#111111] cursor-pointer"
                    >
                      Send another message
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleInquiry} className="mt-3 space-y-3">
                    <input
                      type="text"
                      required
                      value={inqName}
                      onChange={(e) => setInqName(e.target.value)}
                      placeholder="Full name"
                      aria-label="Full name"
                      className="w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm focus:border-[#252525] focus:outline-none"
                    />
                    <input
                      type="email"
                      required
                      value={inqEmail}
                      onChange={(e) => setInqEmail(e.target.value)}
                      placeholder="Email address"
                      aria-label="Email address"
                      className="w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm focus:border-[#252525] focus:outline-none"
                    />
                    <input
                      type="tel"
                      value={inqPhone}
                      onChange={(e) => setInqPhone(e.target.value)}
                      placeholder="Phone number (optional)"
                      aria-label="Phone number"
                      className="w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm focus:border-[#252525] focus:outline-none"
                    />
                    <textarea
                      rows={4}
                      required
                      value={inqMsg}
                      onChange={(e) => setInqMsg(e.target.value)}
                      placeholder="Tell us when you'd like to tour or ask a question..."
                      aria-label="Message"
                      className="w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm focus:border-[#252525] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-md bg-[#C9A227] px-4 py-2.5 text-sm font-semibold text-[#111111] font-bold hover:bg-[#E4C76B] disabled:opacity-60 cursor-pointer"
                    >
                      {submitting ? 'Sending...' : 'Send Inquiry'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Similar Properties */}
      {similar.length > 0 && (
        <section className="mt-16 border-t border-[#EAEAEA] pt-12">
          <Reveal>
            <h2 className="text-2xl font-bold text-[#111111]">Similar Properties</h2>
          </Reveal>
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
            {similar.map((sp, i) => (
              <Reveal key={sp.id} delayMs={i * 75}>
                <PropertyCard property={sp} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Image Lightbox */}
      {lightboxOpen && currentImage && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Property image gallery lightbox"
          className="anim-fade-in fixed inset-0 z-[70] flex items-center justify-center bg-[#111111]/94 p-4 backdrop-blur-sm"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close lightbox"
            className="absolute right-5 top-5 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-[#111111]/80 text-white hover:border-[#C9A227] hover:text-[#E4C76B] transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          {gallery.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIdx((i) => (i - 1 + gallery.length) % gallery.length);
                }}
                className="absolute left-2 sm:left-4 top-1/2 z-20 -translate-y-1/2 flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full border border-white/20 bg-[#111111]/80 text-white hover:bg-[#C9A227] hover:text-[#111111] transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5 sm:h-6 sm:w-6" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIdx((i) => (i + 1) % gallery.length);
                }}
                className="absolute right-2 sm:right-4 top-1/2 z-20 -translate-y-1/2 flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full border border-white/20 bg-[#111111]/80 text-white hover:bg-[#C9A227] hover:text-[#111111] transition-colors cursor-pointer"
              >
                <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6" />
              </button>
            </>
          )}

          <div
            className="anim-lightbox-in relative max-h-[86vh] w-full max-w-5xl"
            onClick={(e) => e.stopPropagation()}
          >
            <SafeImage
              key={currentImage.url}
              src={currentImage.url}
              alt={currentImage.caption || property.title}
              className="mx-auto max-h-[78vh] w-auto max-w-full rounded-md object-contain shadow-2xl"
            />
            <div className="mt-3 flex items-center justify-between gap-4 text-xs text-white/80">
              <span>{currentImage.caption || property.title}</span>
              <span className="font-mono tabular-nums text-[#E4C76B]">
                {activeIdx + 1} / {gallery.length}
              </span>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
