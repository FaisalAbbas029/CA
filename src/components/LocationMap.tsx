import { useState } from 'react';
import { Check, Copy, ExternalLink, MapPin } from 'lucide-react';
import { useTranslation } from '../context/LocaleContext';

interface LocationMapProps {
  address: string;
  city?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  title?: string;
}

export function LocationMap({ address, city, latitude, longitude, title }: LocationMapProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const lat = latitude != null ? Number(latitude) : NaN;
  const lng = longitude != null ? Number(longitude) : NaN;
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
  const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const query = hasCoords ? `${lat},${lng}` : address;
  const externalUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="overflow-hidden rounded-lg border border-[#EAEAEA] bg-[#FFFFFF]">
      {mapsKey && hasCoords ? (
        <iframe
          title={title || `Map showing ${address}`}
          src={`https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(mapsKey)}&q=${encodeURIComponent(query)}`}
          className="h-72 w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      ) : (
        <div className="relative h-64 w-full overflow-hidden bg-[#EEF2F6]">
          <svg
            className="absolute inset-0 h-full w-full"
            viewBox="0 0 800 320"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <rect width="800" height="320" fill="#EDF1F5" />
            <path d="M0 70 L800 95" stroke="#FFFFFF" strokeWidth="14" />
            <path d="M0 190 L800 175" stroke="#FFFFFF" strokeWidth="18" />
            <path d="M0 265 L800 285" stroke="#FFFFFF" strokeWidth="10" />
            <path d="M160 0 L130 320" stroke="#FFFFFF" strokeWidth="12" />
            <path d="M390 0 L415 320" stroke="#FFFFFF" strokeWidth="20" />
            <path d="M630 0 L610 320" stroke="#FFFFFF" strokeWidth="12" />
            <rect x="195" y="102" width="165" height="65" rx="4" fill="#E1E8EE" />
            <rect x="440" y="102" width="150" height="58" rx="4" fill="#D9E8DC" />
            <rect x="440" y="200" width="145" height="60" rx="4" fill="#E1E8EE" />
            <circle cx="402" cy="158" r="36" fill="#C9A227" fillOpacity="0.16" />
            <circle cx="402" cy="158" r="14" fill="#111111" fillOpacity="0.12" />
          </svg>
          <div className="relative z-10 flex h-full flex-col items-center justify-center p-6 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#C9A227] text-[#111111] font-bold shadow-md">
              <MapPin className="h-5 w-5" />
            </div>
            <p className="mt-3 rounded-sm bg-[#FFFFFF]/95 px-3 py-1 text-sm font-bold text-[#111111] shadow-sm">
              {city || t('Property Location')}
            </p>
            {hasCoords && (
              <p className="mt-1 rounded-sm bg-[#111111]/90 px-2 py-0.5 font-mono text-[11px] text-white tabular-nums">
                {lat.toFixed(4)}, {lng.toFixed(4)}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col items-start justify-between gap-3 border-t border-[#EAEAEA] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#111111] break-words">{address}</p>
          {!mapsKey && (
            <p className="mt-0.5 text-xs text-[#777777]">
              {t('Add VITE_GOOGLE_MAPS_API_KEY in environment settings to enable interactive street map tiles.')}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:shrink-0">
          <button
            type="button"
            onClick={copyAddress}
            className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md border border-[#EAEAEA] px-3 py-2 text-xs font-semibold text-[#111111] hover:bg-[#F8F8F6] cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#219653]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? t('Copied') : t('Copy Address')}
          </button>
          <a
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md bg-[#111111] px-3 py-2 text-xs font-semibold text-white hover:bg-[#252525] whitespace-nowrap"
          >
            {t('Open in Google Maps')} <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
