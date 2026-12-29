import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bath, BedDouble, ExternalLink, MapPin, Maximize2 } from 'lucide-react';
import type { PropertySummary } from '../types';
import { formatArea, formatCurrency, statusLabel } from '../utils/propertyMath';
import { SafeImage } from './SafeImage';

interface PropertyMapDiscoveryProps {
  properties: PropertySummary[];
}

interface PlottedProperty {
  property: PropertySummary;
  lat: number;
  lng: number;
  xPercent: number;
  yPercent: number;
}

export function PropertyMapDiscovery({ properties }: PropertyMapDiscoveryProps) {
  const geoProperties = useMemo(() => {
    const valid = properties
      .map((p) => {
        const lat = Number(p.latitude);
        const lng = Number(p.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat === 0 || lng === 0) return null;
        return { property: p, lat, lng };
      })
      .filter((item): item is { property: PropertySummary; lat: number; lng: number } => item !== null);

    if (valid.length === 0) return [];

    const lats = valid.map((v) => v.lat);
    const lngs = valid.map((v) => v.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latSpan = maxLat - minLat || 0.05;
    const lngSpan = maxLng - minLng || 0.05;

    return valid.map<PlottedProperty>((v) => ({
      ...v,
      xPercent: valid.length === 1 ? 50 : 12 + ((v.lng - minLng) / lngSpan) * 76,
      yPercent: valid.length === 1 ? 50 : 14 + (1 - (v.lat - minLat) / latSpan) * 72,
    }));
  }, [properties]);

  const unmappedCount = properties.length - geoProperties.length;
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const selected =
    geoProperties.find((p) => p.property.id === selectedId) || geoProperties[0] || null;

  const googleMapsUrl = selected
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${selected.lat},${selected.lng}`)}`
    : null;

  if (geoProperties.length === 0) {
    return (
      <div className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-10 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#EAEAEA] bg-[#F8F8F6] text-[#8C6D11]">
          <MapPin className="h-5 w-5" />
        </div>
        <h3 className="text-base font-bold text-[#111111]">No map coordinates on matched listings</h3>
        <p className="mt-1.5 text-sm text-[#777777]">
          Switch to Grid or List view to browse all {properties.length} matched{' '}
          {properties.length === 1 ? 'listing' : 'listings'}.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#252525] bg-[#111111] shadow-sm">
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Coordinate Canvas */}
        <div className="relative min-h-[300px] sm:min-h-[380px] overflow-hidden border-b border-white/10 lg:col-span-7 lg:min-h-[460px] lg:border-b-0 lg:border-r">
          {/* Architectural Grid Backdrop */}
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(201,162,39,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(201,162,39,0.28) 1px, transparent 1px)',
              backgroundSize: '42px 42px',
            }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, rgba(201,162,39,0.16), transparent 62%)',
            }}
          />

          {/* Top Bar Legend */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-3 pt-3 sm:px-4 sm:pt-4">
            <span className="rounded bg-[#1A1A1A]/90 px-2.5 py-1 text-[11px] font-semibold text-[#E4C76B] border border-[#C9A227]/35">
              {geoProperties.length} Mapped {geoProperties.length === 1 ? 'Property' : 'Properties'}
            </span>
            {unmappedCount > 0 && (
              <span className="rounded bg-[#1A1A1A]/90 px-2.5 py-1 text-[11px] font-medium text-white/70 border border-white/15">
                {unmappedCount} without coordinates
              </span>
            )}
          </div>

          {/* Interactive Coordinate Pins */}
          <div className="relative h-[250px] sm:h-[320px] w-full lg:h-[400px]">
            {geoProperties.map((item) => {
              const isActive = selected?.property.id === item.property.id;
              return (
                <button
                  key={item.property.id}
                  type="button"
                  onClick={() => setSelectedId(item.property.id)}
                  aria-label={`Select ${item.property.title} at ${formatCurrency(item.property.price, item.property.currency)}`}
                  style={{ left: `${item.xPercent}%`, top: `${item.yPercent}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-md border px-2 py-1 text-[10px] sm:px-2.5 sm:text-[11px] font-bold tabular-nums transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'z-20 scale-110 border-[#E4C76B] bg-[#C9A227] text-[#111111] shadow-lg shadow-[#C9A227]/30'
                      : 'z-10 border-[#C9A227]/50 bg-[#1B1B1B]/95 text-[#FFFFFF] hover:border-[#E4C76B] hover:scale-105'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <MapPin className={`h-3 w-3 ${isActive ? 'text-[#111111]' : 'text-[#E4C76B]'}`} />
                    {formatCurrency(item.property.price, item.property.currency)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Property Preview Panel */}
        <div className="flex flex-col bg-[#FFFFFF] lg:col-span-5">
          {selected && (
            <>
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#1A1A1A]">
                <SafeImage
                  src={selected.property.coverImage || selected.property.images?.[0]?.url}
                  alt={selected.property.title}
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-3 top-3 rounded-sm bg-[#C9A227] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#111111]">
                  {statusLabel(selected.property.listingType)}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <p className="text-xl font-extrabold text-[#111111] tabular-nums">
                    {formatCurrency(selected.property.price, selected.property.currency)}
                    {selected.property.listingType === 'rent' && (
                      <span className="ml-1 text-xs font-medium text-[#777777]">/ mo</span>
                    )}
                  </p>
                  <h3 className="mt-1.5 text-base font-bold text-[#111111] line-clamp-2">
                    {selected.property.title}
                  </h3>
                  <p className="mt-1 flex items-center gap-1 text-xs text-[#777777]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#8C6D11]" />
                    <span className="truncate">
                      {selected.property.address ||
                        `${selected.property.locationCity || ''}, ${selected.property.locationCountry || ''}`}
                    </span>
                  </p>

                  <div className="mt-4 grid grid-cols-3 gap-2 border-y border-[#EAEAEA] py-3 text-xs text-[#111111] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <BedDouble className="h-3.5 w-3.5 text-[#8C6D11]" />
                      {selected.property.bedrooms} Beds
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Bath className="h-3.5 w-3.5 text-[#8C6D11]" />
                      {selected.property.bathrooms} Baths
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Maximize2 className="h-3.5 w-3.5 text-[#8C6D11]" />
                      {formatArea(selected.property.area, selected.property.areaUnit)}
                    </span>
                  </div>

                  <p className="mt-3 font-mono text-[11px] text-[#777777]">
                    {selected.lat.toFixed(5)}, {selected.lng.toFixed(5)}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  <Link
                    to={`/properties/${selected.property.slug}`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#C9A227] px-4 py-2 text-xs font-bold text-[#111111] transition-colors hover:bg-[#E4C76B]"
                  >
                    View Details <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  {googleMapsUrl && (
                    <a
                      href={googleMapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#111111] px-3 py-2 text-xs font-semibold text-[#111111] transition-colors hover:bg-[#F8F8F6]"
                    >
                      Google Maps <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Quick Select Strip */}
      {geoProperties.length > 1 && (
        <div className="flex gap-2 overflow-x-auto border-t border-white/10 bg-[#181818] px-4 py-3">
          {geoProperties.map((item) => {
            const isActive = selected?.property.id === item.property.id;
            return (
              <button
                key={item.property.id}
                type="button"
                onClick={() => setSelectedId(item.property.id)}
                className={`shrink-0 rounded-md border px-3 py-1.5 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#C9A227] bg-[#C9A227]/15 text-[#E4C76B]'
                    : 'border-white/15 bg-white/5 text-white/80 hover:border-white/35'
                }`}
              >
                <p className="text-[11px] font-bold truncate max-w-[160px]">{item.property.title}</p>
                <p className="text-[10px] opacity-80 tabular-nums">
                  {formatCurrency(item.property.price, item.property.currency)}
                </p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
