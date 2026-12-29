import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { isSafeHttpUrl } from '../utils/propertyMath';

interface SafeImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  loading?: 'lazy' | 'eager';
}

export function SafeImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  loading = 'lazy',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = src && isSafeHttpUrl(src) ? src : null;

  if (!validSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#252525]/10 text-[#252525] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Building2 className="h-7 w-7 opacity-60" />
        {fallbackLabel && (
          <span className="mt-2 px-3 text-center text-xs font-medium text-[#777777] line-clamp-1">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
