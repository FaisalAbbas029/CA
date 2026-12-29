export interface HeroSlide {
  id: string;
  label: string;
  alt: string;
  webpSrc: string;
  webpMobileSrc: string;
  fallbackSrc: string;
  objectPosition: string;
  motionVariant: 'zoom-in' | 'pan-right' | 'pan-left' | 'zoom-out';
}

export const HERO_AUTOPLAY_MS = 5000;
export const HERO_TRANSITION_MS = 1400;
export const HERO_FALLBACK_IMAGE = '/assets/hero/slide-1-residence.jpg';

export const DEFAULT_HERO_SLIDES: HeroSlide[] = [
  {
    id: 'residence-dusk',
    label: 'Modern Residence',
    alt: 'Contemporary architectural residence illuminated at dusk with reflecting pool',
    webpSrc: '/assets/hero/slide-1-residence.webp',
    webpMobileSrc: '/assets/hero/slide-1-residence-sm.webp',
    fallbackSrc: '/assets/hero/slide-1-residence.jpg',
    objectPosition: '58% 48%',
    motionVariant: 'zoom-in',
  },
  {
    id: 'coastal-villa',
    label: 'Coastal Villa',
    alt: 'Luxury Mediterranean limestone villa with infinity pool overlooking the Atlantic at sunset',
    webpSrc: '/assets/hero/slide-2-villa.webp',
    webpMobileSrc: '/assets/hero/slide-2-villa-sm.webp',
    fallbackSrc: '/assets/hero/slide-2-villa.jpg',
    objectPosition: '52% 52%',
    motionVariant: 'pan-left',
  },
  {
    id: 'pool-estate',
    label: 'Pool Estate',
    alt: 'Modern architectural estate with illuminated swimming pool and warm twilight interiors',
    webpSrc: '/assets/hero/slide-3-pool.webp',
    webpMobileSrc: '/assets/hero/slide-3-pool-sm.webp',
    fallbackSrc: '/assets/hero/slide-3-pool.jpg',
    objectPosition: '56% 54%',
    motionVariant: 'zoom-out',
  },
  {
    id: 'penthouse-suite',
    label: 'Penthouse Living',
    alt: 'Luxury penthouse living room with floor-to-ceiling windows overlooking sunlit rooftops and river',
    webpSrc: '/assets/hero/slide-4-penthouse.webp',
    webpMobileSrc: '/assets/hero/slide-4-penthouse-sm.webp',
    fallbackSrc: '/assets/hero/slide-4-penthouse.jpg',
    objectPosition: '50% 56%',
    motionVariant: 'pan-right',
  },
  {
    id: 'architectural-home',
    label: 'Architectural Home',
    alt: 'Minimalist contemporary house exterior in pale limestone and cedar with courtyard reflecting water',
    webpSrc: '/assets/hero/slide-5-exterior.webp',
    webpMobileSrc: '/assets/hero/slide-5-exterior-sm.webp',
    fallbackSrc: '/assets/hero/slide-5-exterior.jpg',
    objectPosition: '55% 48%',
    motionVariant: 'zoom-in',
  },
  {
    id: 'terrace-residences',
    label: 'Boulevard Residences',
    alt: 'Prestigious architectural apartment building with planted stone terraces in golden sunset light',
    webpSrc: '/assets/hero/slide-6-terrace.webp',
    webpMobileSrc: '/assets/hero/slide-6-terrace-sm.webp',
    fallbackSrc: '/assets/hero/slide-6-terrace.jpg',
    objectPosition: '58% 45%',
    motionVariant: 'pan-left',
  },
];

const DEFAULT_HERO_ALIASES = new Set([
  '/src/assets/images/hero_modern_residence_1798449069875.jpg',
  '/assets/hero/slide-1-residence.jpg',
  '/assets/hero/slide-1-residence.webp',
]);

/**
 * Combines an optional admin-configured hero image with the curated carousel slides
 * without duplicating the built-in first architectural photograph.
 */
export function buildHeroSlides(customHeroImageUrl?: string | null): HeroSlide[] {
  const trimmed = customHeroImageUrl?.trim() ?? '';
  if (!trimmed || DEFAULT_HERO_ALIASES.has(trimmed)) {
    return DEFAULT_HERO_SLIDES;
  }

  const customSlide: HeroSlide = {
    id: 'featured-custom',
    label: 'Featured Residence',
    alt: 'Featured luxury property showcase',
    webpSrc: trimmed,
    webpMobileSrc: trimmed,
    fallbackSrc: trimmed,
    objectPosition: '50% 50%',
    motionVariant: 'zoom-in',
  };

  return [customSlide, ...DEFAULT_HERO_SLIDES.slice(0, 5)];
}

export function normalizeSlideIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  return ((index % total) + total) % total;
}

export function getNextSlideIndex(current: number, total: number): number {
  return normalizeSlideIndex(current + 1, total);
}

export function getPrevSlideIndex(current: number, total: number): number {
  return normalizeSlideIndex(current - 1, total);
}

/**
 * Returns slide indices that should be kept mounted in the DOM:
 * the active slide, the previous slide (for seamless crossfade exit),
 * and the upcoming slide (eagerly ready for next transition).
 */
export function getMountedSlideIndices(
  current: number,
  previous: number,
  total: number,
): Set<number> {
  const indices = new Set<number>();
  if (total <= 0) return indices;
  indices.add(normalizeSlideIndex(current, total));
  indices.add(normalizeSlideIndex(previous, total));
  indices.add(getNextSlideIndex(current, total));
  return indices;
}

export function shouldAutoAdvance(params: {
  total: number;
  isHovered: boolean;
  isPageHidden: boolean;
  prefersReducedMotion: boolean;
}): boolean {
  return (
    params.total > 1 &&
    !params.isHovered &&
    !params.isPageHidden &&
    !params.prefersReducedMotion
  );
}
