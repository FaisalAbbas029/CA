import { useAuth } from '../context/AuthContext';

interface BrandLogoProps {
  tone?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
}

export function BrandLogo({
  tone = 'dark',
  size = 'md',
  showWordmark = true,
  subtitle,
}: BrandLogoProps) {
  const { settings } = useAuth();
  const logoSrc = settings?.brand.logoUrl || '/assets/ca-logo-monogram.png';
  const siteName = settings?.brand.siteName || 'CHAUDHARY AZHAR UNIPESSOAL LDA';

  const imgHeight =
    size === 'sm' ? 'h-8 sm:h-9' : size === 'lg' ? 'h-12 sm:h-14' : 'h-10 sm:h-11';

  return (
    <span className="inline-flex items-center gap-2.5 shrink-0 max-w-full">
      <img
        src={logoSrc}
        alt="CA Monogram — CHAUDHARY AZHAR UNIPESSOAL LDA"
        className={`${imgHeight} w-auto max-w-[116px] shrink-0 object-contain select-none ${
          tone === 'light'
            ? 'drop-shadow-[0_1px_1px_rgba(17,17,17,0.24)]'
            : ''
        }`}
      />
      {showWordmark && (
        <span className="flex flex-col leading-tight min-w-0">
          <span
            className={`font-extrabold tracking-[0.05em] [word-spacing:0.14em] whitespace-nowrap truncate ${
              size === 'sm'
                ? 'text-[11px] xl:text-xs'
                : size === 'lg'
                  ? 'text-sm sm:text-base'
                  : 'text-xs'
            } ${tone === 'dark' ? 'text-white' : 'text-[#111111]'}`}
          >
            {siteName}
          </span>
          {subtitle && (
            <span
              className={`text-[10px] tracking-[0.14em] uppercase mt-0.5 truncate ${
                tone === 'dark' ? 'text-[#E4C76B]' : 'text-[#8C6D11]'
              }`}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
