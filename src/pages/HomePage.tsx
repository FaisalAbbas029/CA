import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileCheck2,
  KeyRound,
  MapPin,
  Search,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { HeroBackgroundSlider, HeroSliderControls } from '../components/HeroBackgroundSlider';
import { PropertyCardSkeleton, Reveal } from '../components/Motion';
import { PropertyCard } from '../components/PropertyCard';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { LocalizedContent, useTranslation } from '../context/LocaleContext';
import type {
  AgentSummary,
  LocationItem,
  PropertyCategory,
  PropertySummary,
  TestimonialItem,
} from '../types';
import {
  HERO_AUTOPLAY_MS,
  buildHeroSlides,
  getNextSlideIndex,
  shouldAutoAdvance,
} from '../utils/heroSlider';
import { getInitials } from '../utils/propertyMath';
import { useSeoMeta } from '../utils/seo';

export function HomePage() {
  const { settings } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  useSeoMeta({
    title: 'CHAUDHAR AZHAR UNIPESSOAL LDA — Real Estate Marketplace',
    description:
      'Discover residential and commercial real estate sales, rentals, and property management with CHAUDHAR AZHAR UNIPESSOAL LDA in Lisboa, Portugal.',
    image: settings?.hero?.heroImageUrl || null,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'RealEstateAgent',
      name: settings?.brand?.siteName || 'CHAUDHAR AZHAR UNIPESSOAL LDA',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Avenida da Liberdade, Nº 144, 2º Dto',
        postalCode: '1250-146',
        addressLocality: 'Lisboa',
        addressCountry: 'PT',
      },
      geo: {
        '@type': 'GeoCoordinates',
        latitude: 38.71937,
        longitude: -9.14415,
      },
    },
  });

  const [listingType, setListingType] = useState<'sale' | 'rent' | 'commercial'>('sale');
  const [searchLoc, setSearchLoc] = useState('');
  const [searchCat, setSearchCat] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  const [featured, setFeatured] = useState<PropertySummary[]>([]);
  const [latest, setLatest] = useState<PropertySummary[]>([]);
  const [categories, setCategories] = useState<PropertyCategory[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>([]);
  const [activeTestimonial, setActiveTestimonial] = useState(0);
  const [loading, setLoading] = useState(true);
  const [listingError, setListingError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const requestJson = async (url: string) => {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}.`);
        }
        return response.json();
      };
      const listingsRequest = Promise.all([
        requestJson('/api/properties/featured?limit=6'),
        requestJson('/api/properties?sort=newest&pageSize=6'),
      ]);
      const highlightsRequest = Promise.all([
        requestJson('/api/categories'),
        requestJson('/api/locations'),
        requestJson('/api/agents?featured=true'),
        requestJson('/api/testimonials'),
      ]);
      const [listingsResult, highlightsResult] = await Promise.allSettled([
        listingsRequest,
        highlightsRequest,
      ]);
      if (!active) return;

      if (listingsResult.status === 'fulfilled') {
        const [f, l] = listingsResult.value;
        setFeatured(f.properties || []);
        setLatest(l.properties || []);
        setListingError(null);
      } else {
        setListingError('Unable to load property listings right now. Please try again.');
      }

      if (highlightsResult.status === 'fulfilled') {
        const [c, loc, a, t] = highlightsResult.value;
        setCategories(c.categories || []);
        setLocations((loc.locations || []).filter((x: LocationItem) => x.isPopular).slice(0, 4));
        setAgents((a.agents || []).slice(0, 3));
        setTestimonials((t.testimonials || []).slice(0, 6));
        setError(null);
      } else {
        setError('Unable to load marketplace highlights right now.');
      }

      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    params.set('listingType', listingType);
    if (searchLoc.trim()) params.set('q', searchLoc.trim());
    if (searchCat) params.set('category', searchCat);
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    navigate(`/properties?${params.toString()}`);
  };

  const [slideState, setSlideState] = useState({ active: 0, prev: 0 });
  const activeSlide = slideState.active;
  const prevSlide = slideState.prev;
  const [pageHidden, setPageHidden] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const heroSlides = useMemo(
    () => buildHeroSlides(settings?.hero?.heroImageUrl),
    [settings?.hero?.heroImageUrl],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onMotionChange = (ev: MediaQueryListEvent) => setReducedMotion(ev.matches);
    mq.addEventListener('change', onMotionChange);

    const onVisibilityChange = () => setPageHidden(document.hidden);
    onVisibilityChange();
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      mq.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const handleNextSlide = useCallback(() => {
    setSlideState((s) => ({
      active: getNextSlideIndex(s.active, heroSlides.length),
      prev: s.active,
    }));
  }, [heroSlides.length]);

  // Keep slide indices safe if admin updates custom hero image length
  useEffect(() => {
    if (activeSlide >= heroSlides.length) {
      setSlideState({ active: 0, prev: 0 });
    }
  }, [activeSlide, heroSlides.length]);

  // Automatic carousel rotation every 5 seconds (paused only when tab is hidden or reduced motion is active)
  useEffect(() => {
    if (
      !shouldAutoAdvance({
        total: heroSlides.length,
        isHovered: false,
        isPageHidden: pageHidden,
        prefersReducedMotion: reducedMotion,
      })
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      handleNextSlide();
    }, HERO_AUTOPLAY_MS);

    return () => window.clearInterval(timer);
  }, [heroSlides.length, pageHidden, reducedMotion, handleNextSlide]);

  const siteName = settings?.brand.siteName || 'CHAUDHAR AZHAR UNIPESSOAL LDA';
  const heroHeadline = t(settings?.hero.headline || 'Refined real estate representation in Lisbon and beyond.');
  const heroSub = t(
    settings?.hero.subheadline ||
      'Explore residential homes, apartments, villas, rentals, and commercial spaces through a structured property marketplace.',
  );

  const currentTestimonial = testimonials[activeTestimonial] ?? testimonials[0] ?? null;

  return (
    <LocalizedContent>
    <div>
      {/* Hero Section — Automatic cinematic background image slider with stationary content & search card */}
      <section
        aria-roledescription="carousel"
        aria-label="Featured luxury properties showcase"
        className="relative min-h-[560px] sm:min-h-[640px] lg:min-h-[740px] flex flex-col justify-center bg-[#111111] overflow-hidden pt-20 pb-6 sm:pb-8 lg:py-0"
      >
        <HeroBackgroundSlider
          slides={heroSlides}
          activeIndex={activeSlide}
          previousIndex={prevSlide}
          reducedMotion={reducedMotion}
        />

        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 pt-10 pb-2 sm:px-6 sm:pt-14 lg:px-8 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 items-center gap-8 sm:gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left: Staggered Brand Identity + Headline */}
            <div className="lg:col-span-7 min-w-0">
              <p
                style={{ animationDelay: '60ms' }}
                className="anim-fade-up inline-flex items-center gap-2 border-l-2 border-[#C9A227] pl-3 text-[10.5px] sm:text-xs font-bold uppercase tracking-[0.12em] sm:tracking-[0.18em] text-[#E4C76B] max-w-full"
              >
                <span className="break-words">{siteName}</span>
              </p>
              <h1
                style={{ animationDelay: '150ms' }}
                className="anim-fade-up mt-4 sm:mt-5 text-[clamp(1.75rem,4.6vw,3.75rem)] font-extrabold leading-[1.1] tracking-tight text-white max-w-2xl"
              >
                {heroHeadline}
              </h1>
              <p
                style={{ animationDelay: '250ms' }}
                className="anim-fade-up mt-4 sm:mt-5 text-sm sm:text-base lg:text-lg leading-relaxed text-white/85 max-w-xl"
              >
                {heroSub}
              </p>
              <div
                style={{ animationDelay: '340ms' }}
                className="anim-fade-up mt-6 sm:mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4"
              >
                <Link
                  to="/properties"
                  className="group inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-md bg-[#C9A227] px-5 py-3 text-sm font-bold text-[#111111] hover:bg-[#E4C76B] hover:shadow-lg hover:shadow-[#C9A227]/25"
                >
                  {t('Explore Properties')}
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/contact"
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-md border border-white/35 px-5 py-3 text-sm font-semibold text-white hover:border-[#E4C76B] hover:text-[#E4C76B] hover:bg-white/5"
                >
                  {t('Contact Our Office')}
                </Link>
              </div>
            </div>

            {/* Right: Elegant Property Search Card sliding in from right */}
            <div style={{ animationDelay: '220ms' }} className="anim-slide-left lg:col-span-5 min-w-0">
              <form
                onSubmit={handleSearch}
                className="rounded-lg border border-white/15 bg-[#FFFFFF]/98 p-4 shadow-2xl sm:p-6 lg:p-7"
              >
                <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.16em] text-[#8C6D11]">
                  {t('Property Search')}
                </p>
                <h2 className="mt-1 text-lg sm:text-xl font-extrabold text-[#111111]">
                  {t('Find your next property')}
                </h2>

                <div className="mt-4 sm:mt-5 flex items-center gap-1 rounded-md bg-[#F8F8F6] p-1 border border-[#EAEAEA]">
                  {(['sale', 'rent', 'commercial'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setListingType(tab)}
                      className={`flex-1 min-w-0 rounded px-1.5 sm:px-3 py-2 text-[11px] sm:text-sm font-semibold cursor-pointer whitespace-nowrap transition-all duration-200 ${
                        listingType === tab
                          ? 'bg-[#111111] text-[#E4C76B] shadow-xs'
                          : 'text-[#777777] hover:text-[#111111]'
                      }`}
                    >
                      {tab === 'sale' ? t('Buy') : tab === 'rent' ? t('Rent') : t('Commercial')}
                    </button>
                  ))}
                </div>

                <div className="mt-4 space-y-3">
                  <div>
                    <label className="sr-only" htmlFor="hero-location">{t('Location or keyword')}</label>
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C9A227]" />
                      <input
                        id="hero-location"
                        type="text"
                        value={searchLoc}
                        onChange={(e) => setSearchLoc(e.target.value)}
                        placeholder={t('City, neighborhood, or ref ID')}
                        className="w-full rounded-md border border-[#EAEAEA] bg-[#FFFFFF] py-2.5 pl-9 pr-3 text-sm text-[#111111] placeholder:text-[#777777] focus:border-[#C9A227] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="sr-only" htmlFor="hero-category">{t('Property Type')}</label>
                    <select
                      id="hero-category"
                      value={searchCat}
                      onChange={(e) => setSearchCat(e.target.value)}
                      className="w-full rounded-md border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2.5 text-sm text-[#111111] focus:border-[#C9A227] focus:outline-none"
                    >
                      <option value="">{t('All Property Types')}</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.slug}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
                    <div>
                      <label className="sr-only" htmlFor="hero-min">{t('Minimum Price')}</label>
                      <input
                        id="hero-min"
                        type="number"
                        min={0}
                        value={minPrice}
                        onChange={(e) => setMinPrice(e.target.value)}
                        placeholder={t('Min Price')}
                        className="w-full rounded-md border border-[#EAEAEA] px-3 py-2.5 text-sm text-[#111111] placeholder:text-[#777777] tabular-nums focus:border-[#C9A227] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="sr-only" htmlFor="hero-max">{t('Maximum Price')}</label>
                      <input
                        id="hero-max"
                        type="number"
                        min={0}
                        value={maxPrice}
                        onChange={(e) => setMaxPrice(e.target.value)}
                        placeholder={t('Max Price')}
                        className="w-full rounded-md border border-[#EAEAEA] px-3 py-2.5 text-sm text-[#111111] placeholder:text-[#777777] tabular-nums focus:border-[#C9A227] focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="group flex w-full items-center justify-center gap-2 rounded-md bg-[#111111] px-4 py-3 text-sm font-bold text-[#E4C76B] hover:bg-[#252525] cursor-pointer"
                  >
                    <Search className="h-4 w-4 text-[#C9A227] transition-transform duration-300 group-hover:scale-110" />
                    {t('Search Properties')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <HeroSliderControls
          slides={heroSlides}
          activeIndex={activeSlide}
          isPaused={pageHidden}
          reducedMotion={reducedMotion}
        />
      </section>

      {error && (
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <div className="anim-fade-in rounded-md border border-[#DC3545]/30 bg-[#FFFFFF] px-4 py-3 text-sm text-[#DC3545]">
            {error}
          </div>
        </div>
      )}

      {/* 1. Featured Properties */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#8C6D11]">
                {t('Showcase · Demonstration Data')}
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]">
                {t('Featured Properties')}
              </h2>
              <p className="mt-1.5 text-sm text-[#777777]">
                {t('Sample showcase listings demonstrating the marketplace layout until verified company inventory is published.')}
              </p>
            </div>
            <Link
              to="/properties?featured=true"
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#8C6D11] hover:text-[#111111]"
            >
              {t('View all featured')} <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>
        </Reveal>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <PropertyCardSkeleton key={i} />
            ))}
          </div>
        ) : listingError ? (
          <p className="mt-8 text-sm text-[#DC3545]" role="alert">{listingError}</p>
        ) : featured.length === 0 ? (
          <p className="mt-8 text-sm text-[#777777]">{t('No featured listings available right now.')}</p>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {featured.map((prop, idx) => (
              <Reveal key={prop.id} delayMs={Math.min(idx * 65, 320)}>
                <PropertyCard property={prop} />
              </Reveal>
            ))}
          </div>
        )}
      </section>

      {/* 2. Property Categories */}
      <section className="border-y border-[#EAEAEA] bg-[#FFFFFF]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]">
                  {t('Property Categories')}
                </h2>
                <p className="mt-1.5 text-sm text-[#777777]">
                  {t('Browse inventory organized across residential, land, and commercial sectors.')}
                </p>
              </div>
              <Link
                to="/properties"
                className="nav-link-underline text-sm font-semibold text-[#111111] hover:text-[#8C6D11] py-0.5"
              >
                {t('Browse full catalog')}
              </Link>
            </div>
          </Reveal>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat, idx) => (
              <Reveal key={cat.id} delayMs={Math.min(idx * 45, 270)}>
                <Link
                  to={`/properties?category=${cat.slug}`}
                  className="group flex h-full items-start justify-between rounded-lg border border-[#EAEAEA] bg-[#F8F8F6] p-5 hover:-translate-y-0.5 hover:border-[#C9A227] hover:bg-[#FFFFFF] hover:shadow-md"
                >
                  <div>
                    <h3 className="text-base font-bold text-[#111111] group-hover:text-[#8C6D11] transition-colors">
                      {cat.name}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#777777] max-w-[260px]">
                      {cat.description}
                    </p>
                  </div>
                  <span className="ml-3 shrink-0 font-mono text-xs font-semibold text-[#8C6D11] tabular-nums">
                    {cat.propertyCount ?? 0}
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Explore Locations */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <Reveal>
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]">
              {t('Explore Locations')}
            </h2>
            <p className="mt-1.5 text-sm text-[#777777]">
              {t('Sample neighborhood hubs configurable from the Admin Panel.')}
            </p>
          </div>
        </Reveal>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {locations.map((loc, idx) => (
            <Reveal key={loc.id} delayMs={idx * 65}>
              <Link
                to={`/properties?location=${loc.slug}`}
                className="group relative block aspect-[4/3] overflow-hidden rounded-lg bg-[#111111] hover:shadow-xl transition-shadow duration-300"
              >
                <SafeImage
                  src={loc.imageUrl}
                  alt={`${loc.neighborhood || loc.city}`}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-108"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#111111]/88 via-[#111111]/25 to-transparent transition-opacity duration-300 group-hover:opacity-90"
                  aria-hidden="true"
                />
                <div className="absolute bottom-0 left-0 right-0 p-4 text-white transition-transform duration-300 group-hover:-translate-y-0.5">
                  <p className="text-base font-bold">{loc.neighborhood || loc.city}</p>
                  <p className="mt-0.5 text-xs text-[#E4C76B] tabular-nums">
                    {loc.city} · {loc.propertyCount ?? 0} listings
                  </p>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 4. Latest Properties */}
      <section className="border-t border-[#EAEAEA] bg-[#FFFFFF]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]">
                  {t('Latest Listings')}
                </h2>
                <p className="mt-1.5 text-sm text-[#777777]">
                  {t('Recently added demonstration listings across residential and commercial categories.')}
                </p>
              </div>
              <Link
                to="/properties?sort=newest"
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#8C6D11] hover:text-[#111111]"
              >
                {t('See all listings')} <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </div>
          </Reveal>
          {loading ? (
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => <PropertyCardSkeleton key={i} />)}
            </div>
          ) : listingError ? (
            <p className="mt-8 text-sm text-[#DC3545]" role="alert">{listingError}</p>
          ) : latest.length === 0 ? (
            <p className="mt-8 text-sm text-[#777777]">{t('No listings available right now.')}</p>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {latest.map((prop, idx) => (
                <Reveal key={`latest-${prop.id}`} delayMs={Math.min(idx * 65, 320)}>
                  <PropertyCard property={prop} />
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Services */}
      <section className="bg-[#111111] text-white border-y border-[#C9A227]/25 overflow-hidden">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
            <Reveal variant="slide-right" className="lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#E4C76B]">
                {t('Our Services')}
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight">
                Structured representation across residential and commercial property
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-white/75">
                {siteName} provides real estate purchase and sale, leasing and rental, property
                management, and accommodation inquiry coordination through a single digital platform.
              </p>
              <Link
                to="/services"
                className="group mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#E4C76B] hover:text-white"
              >
                {t('Explore all services')} <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </Reveal>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-7">
              {[
                {
                  icon: ShieldCheck,
                  title: '01. Listing Review',
                  desc: 'Administrative approval workflows help ensure submitted property details remain accurate before going live.',
                },
                {
                  icon: Compass,
                  title: '02. Residential & Commercial Search',
                  desc: 'Filter by area, rooms, furnishing, price range, and verification status across property types.',
                },
                {
                  icon: FileCheck2,
                  title: '03. Inquiry Tracking',
                  desc: 'Customers and agents manage inquiries, follow-ups, and status updates inside dedicated portals.',
                },
                {
                  icon: Building2,
                  title: '04. Property Management',
                  desc: 'Centralized administration supports sales, rentals, owner submissions, and company profile control.',
                },
              ].map((svc, idx) => (
                <Reveal key={svc.title} delayMs={idx * 70}>
                  <div className="group h-full rounded-lg border border-white/12 bg-[#252525]/70 p-5 transition-[transform,border-color,background-color] duration-300 hover:-translate-y-0.5 hover:border-[#C9A227]/60 hover:bg-[#252525]">
                    <svc.icon className="h-5 w-5 text-[#C9A227] transition-transform duration-300 group-hover:scale-110" />
                    <h3 className="mt-3 text-base font-bold text-white">{svc.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-white/75">{svc.desc}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Featured Advisors (Demonstration Profiles) */}
      {agents.length > 0 && (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#8C6D11]">
                Sample Profiles · Editable in Admin
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]">
                {t('Property Advisors')}
              </h2>
              <p className="mt-1.5 text-sm text-[#777777]">
                Demonstration advisor directory ready to be populated with verified team profiles.
              </p>
            </div>
            <Link
              to="/agents"
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#8C6D11] hover:text-[#111111]"
            >
              {t('View directory')} <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>
        </Reveal>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {agents.map((ag, idx) => (
            <Reveal key={ag.id} delayMs={idx * 75}>
              <Link
                to={`/agents/${ag.slug}`}
                className="group flex h-full flex-col rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-[#C9A227]/45 hover:shadow-lg"
              >
                <div className="flex items-center gap-4">
                  {ag.avatarUrl ? (
                    <SafeImage
                      src={ag.avatarUrl}
                      alt={ag.displayName}
                      className="h-16 w-16 shrink-0 rounded-md object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-[#111111] text-lg font-bold text-[#E4C76B]">
                      {getInitials(ag.displayName)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-base font-bold text-[#111111] group-hover:text-[#8C6D11] truncate">
                        {ag.displayName}
                      </h3>
                      {ag.isVerified && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#219653]" />}
                    </div>
                    <p className="text-xs text-[#777777] truncate">{ag.designation}</p>
                    <p className="mt-1 text-xs text-[#111111] tabular-nums">
                      {ag.city} · {ag.listingCount ?? 0} sample listings
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-[#777777] line-clamp-2">{ag.bio}</p>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
      )}

      {/* 7. How It Works */}
      <section className="border-y border-[#EAEAEA] bg-[#FFFFFF]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <Reveal>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]">
              {t('How It Works')}
            </h2>
          </Reveal>
          <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3">
            {[
              {
                icon: Search,
                step: '01. Discover & Filter',
                desc: 'Narrow residential or commercial listings by location, budget, bedrooms, and verification status.',
              },
              {
                icon: Users,
                step: '02. Compare & Inquire',
                desc: 'Shortlist favorites, compare specifications side by side, estimate installments, and submit inquiries.',
              },
              {
                icon: KeyRound,
                step: '03. Manage & Publish',
                desc: 'Track inquiry responses in your dashboard and submit new listings directly through the multi-step portal.',
              },
            ].map((item, idx) => (
              <Reveal key={item.step} delayMs={idx * 80}>
                <div className="group border-t border-[#C9A227]/40 pt-5 transition-colors hover:border-[#C9A227]">
                  <item.icon className="h-5 w-5 text-[#C9A227] transition-transform duration-300 group-hover:scale-110" />
                  <h3 className="mt-3 text-base font-bold text-[#111111]">{item.step}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#777777]">{item.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Testimonials Slider (Clearly Labeled as Demonstration Content) */}
      {currentTestimonial && (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]">
                  {t('Client Perspectives')}
                </h2>
                <p className="mt-1.5 text-sm text-[#777777]">
                  Demonstration entries — replace with verified client feedback through the Admin Panel.
                </p>
              </div>
              {testimonials.length > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Previous testimonial"
                    onClick={() =>
                      setActiveTestimonial((i) => (i - 1 + testimonials.length) % testimonials.length)
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EAEAEA] bg-[#FFFFFF] text-[#111111] hover:border-[#C9A227] hover:text-[#8C6D11] cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next testimonial"
                    onClick={() => setActiveTestimonial((i) => (i + 1) % testimonials.length)}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EAEAEA] bg-[#FFFFFF] text-[#111111] hover:border-[#C9A227] hover:text-[#8C6D11] cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="mt-8 rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-7 sm:p-10 shadow-xs">
              <blockquote key={currentTestimonial.id} className="anim-fade-in max-w-3xl">
                <div
                  className="flex items-center gap-1 text-[#C9A227]"
                  aria-label={`${currentTestimonial.rating} out of 5 stars`}
                >
                  {Array.from({ length: currentTestimonial.rating }).map((_, idx) => (
                    <Star key={idx} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="mt-5 text-lg sm:text-xl leading-relaxed text-[#111111] font-medium">
                  “{currentTestimonial.quote}”
                </p>
                <footer className="mt-6 flex items-center justify-between gap-4 border-t border-[#EAEAEA] pt-5">
                  <div>
                    <p className="text-sm font-bold text-[#111111]">
                      {currentTestimonial.authorName}
                    </p>
                    <p className="text-xs text-[#777777]">
                      {currentTestimonial.roleTitle}
                      {currentTestimonial.organization ? ` · ${currentTestimonial.organization}` : ''}
                    </p>
                  </div>
                  {testimonials.length > 1 && (
                    <div className="flex items-center gap-1.5" role="tablist" aria-label="Select testimonial">
                      {testimonials.map((t, idx) => (
                        <button
                          key={t.id}
                          type="button"
                          role="tab"
                          aria-selected={idx === activeTestimonial}
                          aria-label={`Show testimonial ${idx + 1}`}
                          onClick={() => setActiveTestimonial(idx)}
                          className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                            idx === activeTestimonial
                              ? 'w-6 bg-[#C9A227]'
                              : 'w-2 bg-[#EAEAEA] hover:bg-[#C9A227]/50'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </footer>
              </blockquote>
            </div>
          </Reveal>
        </section>
      )}

      {/* 9. Call to Action */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-col items-start justify-between gap-6 rounded-lg bg-[#111111] border border-[#C9A227]/30 p-8 text-white sm:p-10 lg:flex-row lg:items-center hover:border-[#C9A227]/60 transition-colors duration-300">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold tracking-tight">
                Ready to list a residential or commercial property?
              </h2>
              <p className="mt-2 text-sm text-white/75">
                Submit photos, floor details, pricing, and location coordinates in our guided multi-step workflow. Approved listings appear across search immediately.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/agent?tab=add"
                className="rounded-md bg-[#C9A227] px-5 py-2.5 text-sm font-bold text-[#111111] hover:bg-[#E4C76B] hover:shadow-lg hover:shadow-[#C9A227]/20 whitespace-nowrap"
              >
                List Your Property
              </Link>
              <Link
                to="/contact"
                className="rounded-md border border-white/30 px-5 py-2.5 text-sm font-semibold text-white hover:border-[#E4C76B] hover:text-[#E4C76B] hover:bg-white/5 whitespace-nowrap"
              >
                Contact Us
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
    </LocalizedContent>
  );
}
