import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, Bath, BedDouble, Heart, MapPin, Maximize2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/LocaleContext';
import type { PropertySummary } from '../types';
import { formatArea, formatCurrency, statusLabel } from '../utils/propertyMath';
import { SafeImage } from './SafeImage';

interface PropertyCardProps {
  property: PropertySummary;
  view?: 'grid' | 'list';
  onStatusChange?: () => void;
}

export function PropertyCard({ property, view = 'grid', onStatusChange }: PropertyCardProps) {
  const { toggleFavorite, toggleCompare } = useAuth();
  const { t } = useTranslation();
  const [favorited, setFavorited] = useState(Boolean(property.isFavorited));
  const [compared, setCompared] = useState(Boolean(property.isCompared));
  const [heartPulse, setHeartPulse] = useState(false);

  const handleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (property.isDemo) return;
    const res = await toggleFavorite(property.id, favorited);
    if (res !== null) {
      setFavorited(res);
      setHeartPulse(true);
      window.setTimeout(() => setHeartPulse(false), 400);
      onStatusChange?.();
    }
  };

  const handleCompare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (property.isDemo) return;
    const res = await toggleCompare(property.id, compared);
    if (res !== null) {
      setCompared(res);
      onStatusChange?.();
    }
  };

  const locationText = [property.locationNeighborhood, property.locationCity]
    .filter(Boolean)
    .join(', ');

  if (view === 'list') {
    return (
      <article className="group flex flex-col overflow-hidden rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-[#C9A227]/45 hover:shadow-lg sm:flex-row">
        <Link
          to={`/properties/${property.slug}`}
          className="relative block h-56 w-full shrink-0 overflow-hidden bg-[#F8F8F6] sm:h-auto sm:w-72"
        >
          <SafeImage
            src={property.coverImage || property.images?.[0]?.url}
            alt={t(property.title)}
            fallbackLabel={t(property.title)}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
          <span className="anim-fade-in absolute left-3 top-3 rounded-sm bg-[#111111]/92 px-2.5 py-1 text-xs font-semibold text-[#E4C76B] backdrop-blur-xs">
            {property.isDemo ? `DEMO · ${t(statusLabel(property.listingType))}` : t(statusLabel(property.listingType))}
          </span>
        </Link>

        <div className="flex flex-1 flex-col justify-between p-4 sm:p-5 min-w-0">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#777777]">
                  <span>{t(property.categoryName || 'Property')}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{property.referenceCode}</span>
                  {property.isVerified && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#219653]">
                        <ShieldCheck className="h-3.5 w-3.5" /> {t('Verified')}
                      </span>
                    </>
                  )}
                </div>
                <Link
                  to={`/properties/${property.slug}`}
                  className="mt-1.5 block text-base sm:text-lg font-bold text-[#111111] hover:text-[#8C6D11] break-words"
                >
                  {t(property.title)}
                </Link>
              </div>
              <p className="text-lg sm:text-xl font-extrabold text-[#111111] tabular-nums whitespace-nowrap shrink-0">
                {property.isDemo ? t('Coming soon') : formatCurrency(property.price, property.currency)}
                {!property.isDemo && property.listingType === 'rent' && (
                  <span className="text-xs font-medium text-[#777777]">/mo</span>
                )}
              </p>
            </div>

            <p className="mt-2 flex items-center gap-1.5 text-sm text-[#777777]">
              <MapPin className="h-4 w-4 shrink-0 text-[#C9A227]" />
              <span className="truncate">{locationText || property.address}</span>
            </p>

            <p className="mt-3 text-sm text-[#777777] line-clamp-2">{t(property.description)}</p>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EAEAEA] pt-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-[#111111] tabular-nums">
              {property.bedrooms > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <BedDouble className="h-4 w-4 text-[#777777]" /> {property.bedrooms} {t('Beds')}
                </span>
              )}
              {property.bathrooms > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Bath className="h-4 w-4 text-[#777777]" /> {property.bathrooms} {t('Baths')}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Maximize2 className="h-4 w-4 text-[#777777]" /> {formatArea(property.area, property.areaUnit)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCompare}
                disabled={property.isDemo}
                title={property.isDemo ? t('Comparison is disabled for demo listings.') : undefined}
                aria-label={`${t('Compare')} ${t(property.title)}`}
                className={`flex h-9 w-9 items-center justify-center rounded-md border ${
                  property.isDemo ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                } ${
                  compared
                    ? 'border-[#111111] bg-[#111111] text-[#E4C76B]'
                    : 'border-[#EAEAEA] text-[#777777] hover:border-[#111111] hover:text-[#111111]'
                }`}
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleFavorite}
                disabled={property.isDemo}
                title={property.isDemo ? t('Favorites are disabled for demo listings.') : undefined}
                aria-label={`${favorited ? t('Remove') : t('Save')} ${t(property.title)} ${favorited ? t('from') : t('to')} ${t('Favorites')}`}
                className={`flex h-9 w-9 items-center justify-center rounded-md border ${
                  property.isDemo ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                } ${
                  favorited
                    ? 'border-[#C9A227] bg-[#C9A227]/12 text-[#C9A227]'
                    : 'border-[#EAEAEA] text-[#777777] hover:border-[#C9A227] hover:text-[#C9A227]'
                }`}
              >
                <Heart className={`h-4 w-4 ${favorited ? 'fill-current' : ''} ${heartPulse ? 'anim-heart-pop' : ''}`} />
              </button>
              <Link
                to={`/properties/${property.slug}`}
                className="rounded-md bg-[#111111] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C9A227] hover:text-[#111111] whitespace-nowrap"
              >
                {t('View Details')}
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-[#C9A227]/45 hover:shadow-xl">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#F8F8F6]">
        <Link to={`/properties/${property.slug}`} className="block h-full w-full">
          <SafeImage
            src={property.coverImage || property.images?.[0]?.url}
            alt={t(property.title)}
            fallbackLabel={t(property.title)}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
          />
        </Link>
        <span className="anim-fade-in absolute left-3 top-3 rounded-sm bg-[#111111]/92 px-2.5 py-1 text-xs font-semibold text-[#E4C76B] backdrop-blur-xs">
          {property.isDemo ? `DEMO · ${t(statusLabel(property.listingType))}` : t(statusLabel(property.listingType))}
        </span>
        <div className="absolute right-3 top-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCompare}
            disabled={property.isDemo}
            title={property.isDemo ? t('Comparison is disabled for demo listings.') : undefined}
            aria-label={`${t('Compare')} ${t(property.title)}`}
            className={`flex h-9 w-9 items-center justify-center rounded-sm bg-[#FFFFFF]/95 shadow-xs ${
              property.isDemo ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:scale-105'
            } ${
              compared ? 'text-[#8C6D11]' : 'text-[#111111] hover:text-[#8C6D11]'
            }`}
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleFavorite}
            disabled={property.isDemo}
            title={property.isDemo ? t('Favorites are disabled for demo listings.') : undefined}
            aria-label={`${favorited ? t('Remove') : t('Save')} ${t(property.title)} ${favorited ? t('from') : t('to')} ${t('Favorites')}`}
            className={`flex h-9 w-9 items-center justify-center rounded-sm bg-[#FFFFFF]/95 shadow-xs ${
              property.isDemo ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:scale-105'
            } ${
              favorited ? 'text-[#C9A227]' : 'text-[#111111] hover:text-[#C9A227]'
            }`}
          >
            <Heart className={`h-4 w-4 ${favorited ? 'fill-current' : ''} ${heartPulse ? 'anim-heart-pop' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5 min-w-0">
        <div className="flex items-center justify-between gap-2 text-xs text-[#777777]">
          <span className="truncate">
            {t(property.categoryName || 'Property')}
            {property.isVerified && ` · ${t('Verified')}`}
          </span>
          <span className="font-mono tabular-nums shrink-0">{property.referenceCode}</span>
        </div>

        <Link
          to={`/properties/${property.slug}`}
          className="mt-1.5 text-base font-bold text-[#111111] hover:text-[#8C6D11] line-clamp-2 break-words"
        >
          {t(property.title)}
        </Link>

        <p className="mt-1 flex items-center gap-1 text-xs text-[#777777] min-w-0">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C9A227]" />
          <span className="truncate">{locationText || property.address}</span>
        </p>

        <div className="mt-4 mb-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium text-[#111111] tabular-nums">
          {property.bedrooms > 0 && (
            <span className="inline-flex items-center gap-1">
              <BedDouble className="h-3.5 w-3.5 text-[#777777]" /> {property.bedrooms}
            </span>
          )}
          {property.bathrooms > 0 && (
            <span className="inline-flex items-center gap-1">
              <Bath className="h-3.5 w-3.5 text-[#777777]" /> {property.bathrooms}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Maximize2 className="h-3.5 w-3.5 text-[#777777]" /> {formatArea(property.area, property.areaUnit)}
          </span>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[#EAEAEA] pt-4">
          <p className="text-base sm:text-lg font-extrabold text-[#111111] tabular-nums">
            {property.isDemo ? t('Coming soon') : formatCurrency(property.price, property.currency)}
            {!property.isDemo && property.listingType === 'rent' && (
              <span className="text-xs font-medium text-[#777777]">/mo</span>
            )}
          </p>
          <Link
            to={`/properties/${property.slug}`}
            className="nav-link-underline text-xs font-semibold text-[#8C6D11] hover:text-[#111111] whitespace-nowrap py-0.5"
          >
            {t('View Details')}
          </Link>
        </div>
      </div>
    </article>
  );
}
