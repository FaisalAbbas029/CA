import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { BellPlus, LayoutGrid, List, MapPin, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { PropertyCard } from '../components/PropertyCard';
import { PropertyMapDiscovery } from '../components/PropertyMapDiscovery';
import { PropertyCardSkeleton } from '../components/Motion';
import { useAuth } from '../context/AuthContext';
import { LocalizedContent, useTranslation } from '../context/LocaleContext';
import { authFetch, optionalAuthFetch } from '../lib/firebase';
import type { LocationItem, PropertyCategory, PropertySummary } from '../types';
import { formatCurrency, statusLabel } from '../utils/propertyMath';
import { useSeoMeta } from '../utils/seo';

export function PropertiesPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, notify } = useAuth();

  const [properties, setProperties] = useState<PropertySummary[]>([]);
  const [categories, setCategories] = useState<PropertyCategory[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [demoMode, setDemoMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'grid' | 'list' | 'map'>('grid');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [autocompleteOpen, setAutocompleteOpen] = useState(false);

  const q = searchParams.get('q') || '';
  const listingType = searchParams.get('listingType') || '';
  const category = searchParams.get('category') || '';
  const location = searchParams.get('location') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const bedrooms = searchParams.get('bedrooms') || '';
  const bathrooms = searchParams.get('bathrooms') || '';
  const minArea = searchParams.get('minArea') || '';
  const maxArea = searchParams.get('maxArea') || '';
  const furnishing = searchParams.get('furnishing') || '';
  const verified = searchParams.get('verified') === 'true';
  const featured = searchParams.get('featured') === 'true';
  const sort = searchParams.get('sort') || 'newest';
  const page = Math.max(1, Number(searchParams.get('page') || 1));

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const pageHeading =
    listingType === 'sale'
      ? t('Properties for Sale')
      : listingType === 'rent'
        ? t('Properties for Rent')
        : listingType === 'commercial'
          ? t('Commercial Real Estate')
          : t('Explore Properties');

  useSeoMeta({
    title: pageHeading,
    description: demoMode
      ? `Browse ${total} fictional sample properties in the CHAUDHAR AZHAR UNIPESSOAL LDA demonstration catalog.`
      : `Browse ${total} ${listingType ? listingType : 'residential and commercial'} property listings with CHAUDHAR AZHAR UNIPESSOAL LDA.`,
  });

  const locationSuggestions = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return [];
    return locations
      .filter((loc) => {
        const label = `${loc.neighborhood || ''} ${loc.city} ${loc.country}`.toLowerCase();
        return label.includes(query);
      })
      .slice(0, 6);
  }, [locations, q]);

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ key: string; label: string }> = [];
    if (q) chips.push({ key: 'q', label: `${t('Search')}: ${q}` });
    if (listingType) chips.push({ key: 'listingType', label: `${t('Type')}: ${t(statusLabel(listingType))}` });
    if (category) {
      const cat = categories.find((c) => c.slug === category);
      chips.push({ key: 'category', label: `${t('Category')}: ${cat?.name || category}` });
    }
    if (location) {
      const loc = locations.find((l) => l.slug === location);
      const label = loc ? (loc.neighborhood ? `${loc.neighborhood}, ${loc.city}` : loc.city) : location;
      chips.push({ key: 'location', label: `${t('Location')}: ${label}` });
    }
    if (minPrice) chips.push({ key: 'minPrice', label: `${t('Min')} ${formatCurrency(minPrice, demoMode ? 'EUR' : 'USD')}` });
    if (maxPrice) chips.push({ key: 'maxPrice', label: `${t('Max')} ${formatCurrency(maxPrice, demoMode ? 'EUR' : 'USD')}` });
    if (bedrooms) chips.push({ key: 'bedrooms', label: `${bedrooms}+ ${t('Beds')}` });
    if (bathrooms) chips.push({ key: 'bathrooms', label: `${bathrooms}+ ${t('Baths')}` });
    if (minArea) chips.push({ key: 'minArea', label: `${t('Min')} ${Number(minArea).toLocaleString()} ${demoMode ? 'm²' : 'sq ft'}` });
    if (maxArea) chips.push({ key: 'maxArea', label: `${t('Max')} ${Number(maxArea).toLocaleString()} ${demoMode ? 'm²' : 'sq ft'}` });
    if (furnishing) chips.push({ key: 'furnishing', label: t(statusLabel(furnishing)) });
    if (verified) chips.push({ key: 'verified', label: t('Verified listings only') });
    if (featured) chips.push({ key: 'featured', label: t('Featured only') });
    return chips;
  }, [
    q,
    listingType,
    category,
    categories,
    location,
    locations,
    minPrice,
    maxPrice,
    bedrooms,
    bathrooms,
    minArea,
    maxArea,
    demoMode,
    furnishing,
    verified,
    featured,
    t,
  ]);

  const loadMetadata = useCallback(async () => {
    try {
      const [cRes, lRes] = await Promise.all([fetch('/api/categories'), fetch('/api/locations')]);
      const [cData, lData] = await Promise.all([cRes.json(), lRes.json()]);
      setCategories(cData.categories || []);
      setLocations(lData.locations || []);
    } catch {
      // Non-fatal metadata load failure
    }
  }, []);

  const loadProperties = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams(searchParams);
      if (!qs.has('pageSize')) qs.set('pageSize', '9');
      const res = await optionalAuthFetch(`/api/properties?${qs.toString()}`);
      if (!res.ok) throw new Error(t('Failed to fetch listings.'));
      const data = await res.json();
      setProperties(data.properties || []);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
      setDemoMode(data.demoMode === true);
    } catch {
      setError(t('Unable to load property listings right now. Please try again.'));
    } finally {
      setLoading(false);
    }
  }, [searchParams, t]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    void loadProperties();
  }, [loadProperties]);

  useEffect(() => {
    if (!showFiltersMobile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowFiltersMobile(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showFiltersMobile]);

  const handleSaveAlert = async () => {
    if (demoMode) {
      notify(t('Search alerts are disabled in the demonstration catalog.'), 'info');
      return;
    }
    if (!user) {
      notify(t('Please sign in to save property alerts.'), 'info');
      return;
    }
    const labelParts = [
      listingType ? listingType.toUpperCase() : 'All',
      category || t('All Types'),
      location || q || t('Any Location'),
    ];
    const criteria: Record<string, string | number | boolean> = {};
    searchParams.forEach((v, k) => {
      if (k !== 'page') criteria[k] = v;
    });
    try {
      const res = await authFetch('/api/alerts', {
        method: 'POST',
        body: JSON.stringify({ name: labelParts.join(' · '), criteria, emailAlerts: true }),
      });
      if (res.ok) {
        notify(t('Property alert saved to your dashboard.'), 'success');
      } else {
        notify(t('Unable to save property alert.'), 'error');
      }
    } catch {
      notify(t('Unable to save property alert.'), 'error');
    }
  };

  const filterPanel = (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-[#111111]">{t('Filters')}</h2>
        <button
          type="button"
          onClick={clearFilters}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#8C6D11] hover:text-[#111111] transition-colors cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" /> {t('Clear all')}
        </button>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#111111]" htmlFor="f-q">
          {t('Keyword or Ref ID')}
        </label>
        <div className="relative mt-1.5">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
          <input
            id="f-q"
            type="text"
            autoComplete="off"
            value={q}
            onFocus={() => setAutocompleteOpen(true)}
            onBlur={() => setTimeout(() => setAutocompleteOpen(false), 140)}
            onChange={(e) => {
              updateParam('q', e.target.value);
              setAutocompleteOpen(true);
            }}
            placeholder={t('City, title, or ref ID')}
            aria-autocomplete="list"
            aria-expanded={autocompleteOpen && locationSuggestions.length > 0}
            className="w-full rounded-md border border-[#EAEAEA] py-2 pl-9 pr-3 text-sm focus:border-[#252525] focus:outline-none"
          />
          {autocompleteOpen && locationSuggestions.length > 0 && (
            <ul
              role="listbox"
              aria-label={t('Matching locations')}
              className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-md border border-[#EAEAEA] bg-[#FFFFFF] py-1 shadow-lg"
            >
              {locationSuggestions.map((loc) => {
                const label = loc.neighborhood
                  ? `${loc.neighborhood}, ${loc.city}`
                  : `${loc.city}, ${loc.country}`;
                return (
                  <li key={loc.id} role="option" aria-selected={location === loc.slug}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        const next = new URLSearchParams(searchParams);
                        next.set('location', loc.slug);
                        next.delete('q');
                        next.set('page', '1');
                        setSearchParams(next);
                        setAutocompleteOpen(false);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#111111] hover:bg-[#F8F8F6] cursor-pointer"
                    >
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#8C6D11]" />
                      <span className="truncate font-medium">{label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#111111]" htmlFor="f-type">
          {t('Listing Type')}
        </label>
        <select
          id="f-type"
          value={listingType}
          onChange={(e) => updateParam('listingType', e.target.value)}
          className="mt-1.5 w-full rounded-md border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-sm focus:border-[#252525] focus:outline-none"
        >
          <option value="">{t('All Listing Types')}</option>
          <option value="sale">{t('For Sale')}</option>
          <option value="rent">{t('For Rent')}</option>
          <option value="commercial">{t('Commercial')}</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#111111]" htmlFor="f-cat">
          {t('Property Category')}
        </label>
        <select
          id="f-cat"
          value={category}
          onChange={(e) => updateParam('category', e.target.value)}
          className="mt-1.5 w-full rounded-md border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-sm focus:border-[#252525] focus:outline-none"
        >
          <option value="">{t('All Categories')}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#111111]" htmlFor="f-loc">
          {t('Location')}
        </label>
        <select
          id="f-loc"
          value={location}
          onChange={(e) => updateParam('location', e.target.value)}
          className="mt-1.5 w-full rounded-md border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-sm focus:border-[#252525] focus:outline-none"
        >
          <option value="">{t('All Locations')}</option>
          {locations.map((l) => (
            <option key={l.id} value={l.slug}>
              {l.neighborhood ? `${l.neighborhood}, ${l.city}` : l.city}
            </option>
          ))}
        </select>
      </div>

      <div>
        <span className="block text-xs font-semibold text-[#111111]">
          {t('Price Range')}{demoMode ? ' (EUR)' : ''}
        </span>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            value={minPrice}
            onChange={(e) => updateParam('minPrice', e.target.value)}
            placeholder={t('Min')}
            aria-label={t('Minimum price')}
            className="w-full rounded-md border border-[#EAEAEA] px-2.5 py-2 text-sm tabular-nums focus:border-[#252525] focus:outline-none"
          />
          <input
            type="number"
            min={0}
            value={maxPrice}
            onChange={(e) => updateParam('maxPrice', e.target.value)}
            placeholder={t('Max')}
            aria-label={t('Maximum price')}
            className="w-full rounded-md border border-[#EAEAEA] px-2.5 py-2 text-sm tabular-nums focus:border-[#252525] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs font-semibold text-[#111111]" htmlFor="f-beds">
            {t('Min Beds')}
          </label>
          <select
            id="f-beds"
            value={bedrooms}
            onChange={(e) => updateParam('bedrooms', e.target.value)}
            className="mt-1.5 w-full rounded-md border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-2 text-sm focus:border-[#252525] focus:outline-none"
          >
            <option value="">{t('Any')}</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>{n}+</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#111111]" htmlFor="f-baths">
            {t('Min Baths')}
          </label>
          <select
            id="f-baths"
            value={bathrooms}
            onChange={(e) => updateParam('bathrooms', e.target.value)}
            className="mt-1.5 w-full rounded-md border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-2 text-sm focus:border-[#252525] focus:outline-none"
          >
            <option value="">{t('Any')}</option>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>{n}+</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <span className="block text-xs font-semibold text-[#111111]">
          {t('Area')}{demoMode ? ' (m²)' : ''}
        </span>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            value={minArea}
            onChange={(e) => updateParam('minArea', e.target.value)}
            placeholder={t('Min')}
            aria-label={t('Minimum area')}
            className="w-full rounded-md border border-[#EAEAEA] px-2.5 py-2 text-sm tabular-nums focus:border-[#252525] focus:outline-none"
          />
          <input
            type="number"
            min={0}
            value={maxArea}
            onChange={(e) => updateParam('maxArea', e.target.value)}
            placeholder={t('Max')}
            aria-label={t('Maximum area')}
            className="w-full rounded-md border border-[#EAEAEA] px-2.5 py-2 text-sm tabular-nums focus:border-[#252525] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#111111]" htmlFor="f-furn">
          {t('Furnishing')}
        </label>
        <select
          id="f-furn"
          value={furnishing}
          onChange={(e) => updateParam('furnishing', e.target.value)}
          className="mt-1.5 w-full rounded-md border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-sm focus:border-[#252525] focus:outline-none"
        >
          <option value="">{t('Any Status')}</option>
          <option value="furnished">{t('Furnished')}</option>
          <option value="semi_furnished">{t('Semi-Furnished')}</option>
          <option value="unfurnished">{t('Unfurnished')}</option>
        </select>
      </div>

      <div className="space-y-2 border-t border-[#EAEAEA] pt-4">
        <label className="flex items-center gap-2 text-sm text-[#111111] cursor-pointer">
          <input
            type="checkbox"
            checked={verified}
            onChange={(e) => updateParam('verified', e.target.checked ? 'true' : '')}
            className="h-4 w-4 rounded border-[#EAEAEA] accent-[#111111]"
          />
          {t('Verified listings only')}
        </label>
        <label className="flex items-center gap-2 text-sm text-[#111111] cursor-pointer">
          <input
            type="checkbox"
            checked={featured}
            onChange={(e) => updateParam('featured', e.target.checked ? 'true' : '')}
            className="h-4 w-4 rounded border-[#EAEAEA] accent-[#111111]"
          />
          {t('Featured only')}
        </label>
      </div>

      <button
        type="button"
        onClick={handleSaveAlert}
        disabled={demoMode}
        title={demoMode ? t('Search alerts are disabled in demo mode.') : undefined}
        className={`flex w-full items-center justify-center gap-2 rounded-md border border-[#111111] px-3 py-2 text-xs font-semibold text-[#111111] transition-colors ${
          demoMode ? 'cursor-not-allowed opacity-50' : 'hover:bg-[#111111] hover:text-white cursor-pointer'
        }`}
      >
        <BellPlus className="h-4 w-4" /> {demoMode ? t('Alerts disabled in demo') : t('Save Search Alert')}
      </button>
    </div>
  );

  return (
    <LocalizedContent>
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#EAEAEA] pb-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#111111]">
            {listingType === 'sale'
              ? t('Properties for Sale')
              : listingType === 'rent'
                ? t('Properties for Rent')
                : listingType === 'commercial'
                  ? t('Commercial Real Estate')
                  : t('Explore Properties')}
          </h1>
          <p className="mt-1 text-sm text-[#777777] tabular-nums">
            {total} {t(total === 1 ? 'listing' : 'listings')} {t('matched your criteria')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowFiltersMobile(true)}
            className="inline-flex lg:hidden items-center gap-2 rounded-md border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#111111] cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" /> {t('Filters')}
          </button>

          <select
            aria-label={t('Sort properties')}
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="rounded-md border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#111111] focus:border-[#252525] focus:outline-none"
          >
            <option value="newest">{t('Sort: Newest')}</option>
            <option value="price_asc">{t('Price: Low to High')}</option>
            <option value="price_desc">{t('Price: High to Low')}</option>
            <option value="popular">{t('Most Popular')}</option>
          </select>

          <div className="flex items-center rounded-md border border-[#EAEAEA] bg-[#FFFFFF] p-0.5">
            <button
              type="button"
              onClick={() => setView('grid')}
              aria-label={t('Grid view')}
              aria-pressed={view === 'grid'}
              className={`rounded p-1.5 transition-colors duration-200 cursor-pointer ${
                view === 'grid' ? 'bg-[#111111] text-[#E4C76B]' : 'text-[#777777] hover:text-[#111111]'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              aria-label={t('List view')}
              aria-pressed={view === 'list'}
              className={`rounded p-1.5 transition-colors duration-200 cursor-pointer ${
                view === 'list' ? 'bg-[#111111] text-[#E4C76B]' : 'text-[#777777] hover:text-[#111111]'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setView('map')}
              aria-label={t('Map view')}
              aria-pressed={view === 'map'}
              className={`rounded p-1.5 transition-colors duration-200 cursor-pointer ${
                view === 'map' ? 'bg-[#111111] text-[#E4C76B]' : 'text-[#777777] hover:text-[#111111]'
              }`}
            >
              <MapPin className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {demoMode && (
        <div className="mt-5 rounded-md border border-[#C9A227]/40 bg-[#F8F8F6] px-4 py-3 text-sm text-[#111111]" role="note">
          <span className="font-bold text-[#8C6D11]">{t('Demonstration catalog.')}</span>{' '}
          {t('These fictional sample listings are not available inventory. Search and filters are active; saved alerts are disabled.')}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-5">
            {filterPanel}
          </div>
        </aside>

        {/* Results Grid / List / Map */}
        <div className="lg:col-span-9">
          {activeFilterChips.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2" aria-label={t('Active filters')}>
              {activeFilterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => updateParam(chip.key, '')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#C9A227]/40 bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#111111] hover:border-[#111111] transition-colors cursor-pointer"
                >
                  <span>{chip.label}</span>
                  <X className="h-3 w-3 text-[#8C6D11]" />
                </button>
              ))}
              <button
                type="button"
                onClick={clearFilters}
                className="px-2 py-1 text-xs font-semibold text-[#8C6D11] hover:text-[#111111] transition-colors cursor-pointer"
              >
                {t('Clear all')}
              </button>
            </div>
          )}

          {error && (
            <div className="mb-6 rounded-md border border-[#DC3545]/30 bg-[#FFFFFF] p-4 text-sm text-[#DC3545]">
              {error}
            </div>
          )}

          {loading ? (
            <div
              className={
                view === 'list'
                  ? 'flex flex-col gap-5'
                  : 'grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3'
              }
            >
              {(view === 'list' ? [1, 2, 3, 4] : [1, 2, 3, 4, 5, 6]).map((i) => (
                <PropertyCardSkeleton key={i} view={view === 'list' ? 'list' : 'grid'} />
              ))}
            </div>
          ) : properties.length === 0 ? (
            <div className="anim-fade-up rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-12 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#F8F8F6] text-[#8C6D11] border border-[#EAEAEA]">
                <Search className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-[#111111]">{t('No matching properties found')}</h3>
              <p className="mt-2 text-sm text-[#777777]">
                {t('Adjust your price bracket, location, or category filters to see more listings.')}
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 rounded-md bg-[#111111] px-4 py-2 text-sm font-semibold text-white hover:bg-[#C9A227] hover:text-[#111111] transition-colors cursor-pointer"
              >
                {t('Reset All Filters')}
              </button>
            </div>
          ) : view === 'map' ? (
            <div key={`${searchParams.toString()}-map`} className="anim-fade-in">
              <PropertyMapDiscovery properties={properties} />
            </div>
          ) : (
            <div
              key={`${searchParams.toString()}-${view}`}
              className={`anim-fade-in ${
                view === 'grid'
                  ? 'grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3'
                  : 'flex flex-col gap-5'
              }`}
            >
              {properties.map((prop, idx) => (
                <div
                  key={prop.id}
                  className="anim-fade-up"
                  style={{ animationDelay: `${Math.min(idx, 8) * 45}ms`, animationFillMode: 'both' }}
                >
                  <PropertyCard property={prop} view={view} />
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => updateParam('page', String(page - 1))}
                className="rounded-md border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#111111] disabled:opacity-40 cursor-pointer"
              >
                {t('Previous')}
              </button>
              <span className="px-3 text-xs font-semibold text-[#777777] tabular-nums">
                {t('Page')} {page} {t('of')} {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => updateParam('page', String(page + 1))}
                className="rounded-md border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#111111] disabled:opacity-40 cursor-pointer"
              >
                {t('Next')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {showFiltersMobile && createPortal(
        <div className="fixed inset-0 z-[60] flex lg:hidden">
          <div
            className="anim-fade-in fixed inset-0 bg-[#111111]/55 backdrop-blur-[2px]"
            onClick={() => setShowFiltersMobile(false)}
          />
          <div className="anim-slide-left relative z-10 ml-auto flex h-full w-full max-w-xs flex-col overflow-y-auto bg-[#FFFFFF] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#EAEAEA] pb-3">
              <span className="text-base font-bold text-[#111111]">{t('Filter Properties')}</span>
              <button
                type="button"
                onClick={() => setShowFiltersMobile(false)}
                aria-label={t('Close filters')}
                className="rounded-md p-1 text-[#777777] hover:bg-[#F8F8F6] hover:text-[#111111] transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {filterPanel}
          </div>
        </div>,
        document.body,
      )}
    </div>
    </LocalizedContent>
  );
}
