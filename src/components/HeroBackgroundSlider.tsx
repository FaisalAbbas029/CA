import { useEffect, useMemo, useRef, useState } from 'react';
import {
  HERO_AUTOPLAY_MS,
  HERO_FALLBACK_IMAGE,
  getMountedSlideIndices,
  getNextSlideIndex,
  type HeroSlide,
} from '../utils/heroSlider';

interface HeroBackgroundSliderProps {
  slides: HeroSlide[];
  activeIndex: number;
  previousIndex: number;
  reducedMotion: boolean;
}

const MOTION_CLASS_BY_VARIANT: Record<HeroSlide['motionVariant'], string> = {
  'zoom-in': 'hero-kb-zoom-in',
  'pan-left': 'hero-kb-pan-left',
  'pan-right': 'hero-kb-pan-right',
  'zoom-out': 'hero-kb-zoom-out',
};

export function HeroBackgroundSlider({
  slides,
  activeIndex,
  previousIndex,
  reducedMotion,
}: HeroBackgroundSliderProps) {
  const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());
  const preloadedRef = useRef<Set<string>>(new Set());

  const mountedIndices = useMemo(
    () => getMountedSlideIndices(activeIndex, previousIndex, slides.length),
    [activeIndex, previousIndex, slides.length],
  );

  // Preload the next slide early so transitions never stall or flash white.
  useEffect(() => {
    if (slides.length <= 1 || typeof window === 'undefined') return;
    const nextIdx = getNextSlideIndex(activeIndex, slides.length);
    const nextSlide = slides[nextIdx];
    if (!nextSlide) return;

    const isMobile = window.innerWidth <= 900;
    const preferredSrc = isMobile ? nextSlide.webpMobileSrc : nextSlide.webpSrc;
    if (preloadedRef.current.has(preferredSrc)) return;

    const img = new Image();
    img.decoding = 'async';
    img.src = preferredSrc;
    preloadedRef.current.add(preferredSrc);
  }, [activeIndex, slides]);

  const markFailed = (src: string) => {
    setFailedUrls((prev) => {
      if (prev.has(src)) return prev;
      const next = new Set(prev);
      next.add(src);
      return next;
    });
  };

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden bg-[#111111]"
      aria-hidden="true"
    >
      {slides.map((slide, idx) => {
        if (!mountedIndices.has(idx)) return null;

        const isActive = idx === activeIndex;
        const isPrev = idx === previousIndex && previousIndex !== activeIndex;
        const useFallback = failedUrls.has(slide.webpSrc) || failedUrls.has(slide.fallbackSrc);
        const motionClass = reducedMotion ? '' : MOTION_CLASS_BY_VARIANT[slide.motionVariant];
        const showKenBurns = isActive || isPrev;

        return (
          <div
            key={slide.id}
            data-hero-slide={slide.id}
            data-active={isActive ? 'true' : 'false'}
            style={{
              zIndex: isActive ? 2 : isPrev ? 1 : 0,
            }}
            className={`absolute inset-0 transition-opacity duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isActive ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {useFallback ? (
              <img
                src={HERO_FALLBACK_IMAGE}
                alt={slide.alt}
                decoding="async"
                style={{ objectPosition: slide.objectPosition }}
                className={`h-full w-full object-cover will-change-transform ${
                  showKenBurns ? motionClass : ''
                }`}
              />
            ) : (
              <picture className="block h-full w-full">
                {slide.webpSrc.endsWith('.webp') && (
                  <source
                    type="image/webp"
                    srcSet={`${slide.webpMobileSrc} 900w, ${slide.webpSrc} 1400w`}
                    sizes="100vw"
                  />
                )}
                <img
                  src={slide.fallbackSrc}
                  alt={slide.alt}
                  loading={idx === 0 || isActive ? 'eager' : 'lazy'}
                  decoding={idx === 0 || isActive ? 'sync' : 'async'}
                  fetchPriority={idx === 0 ? 'high' : isActive ? 'auto' : 'low'}
                  referrerPolicy="no-referrer"
                  onError={() => markFailed(slide.fallbackSrc)}
                  style={{ objectPosition: slide.objectPosition }}
                  className={`h-full w-full object-cover will-change-transform ${
                    showKenBurns ? motionClass : ''
                  }`}
                />
              </picture>
            )}
          </div>
        );
      })}

      {/* Readability overlays kept stationary above all image slides */}
      <div className="absolute inset-0 z-[3] bg-gradient-to-r from-[#111111]/88 via-[#111111]/58 to-[#111111]/46" />
      <div className="absolute inset-0 z-[3] bg-gradient-to-t from-[#111111]/72 via-transparent to-[#111111]/55" />
    </div>
  );
}

interface HeroSliderControlsProps {
  slides: HeroSlide[];
  activeIndex: number;
  isPaused: boolean;
  reducedMotion: boolean;
}

export function HeroSliderControls({
  slides,
  activeIndex,
  isPaused,
  reducedMotion,
}: HeroSliderControlsProps) {
  if (slides.length <= 1) return null;

  const currentSlide = slides[activeIndex];

  return (
    <div className="pointer-events-none relative z-10 mt-6 lg:mt-0 lg:absolute lg:bottom-6 lg:left-0 lg:right-0">
      <div className="mx-auto flex w-full max-w-[1440px] items-center px-4 sm:px-6 lg:px-8">
        {/* Passive slide progress indicators (no manual navigation buttons) */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2" aria-hidden="true">
            {slides.map((slide, idx) => {
              const active = idx === activeIndex;
              return (
                <span
                  key={slide.id}
                  className={`relative block h-1.5 overflow-hidden rounded-full transition-all duration-300 ${
                    active ? 'w-9 sm:w-12 bg-white/30' : 'w-4 sm:w-5 bg-white/28'
                  }`}
                >
                  {active && (
                    <span
                      key={`${slide.id}-${activeIndex}`}
                      style={{
                        animationDuration: `${HERO_AUTOPLAY_MS}ms`,
                        animationPlayState: isPaused || reducedMotion ? 'paused' : 'running',
                      }}
                      className={
                        reducedMotion
                          ? 'block h-full w-full bg-[#C9A227]'
                          : 'hero-progress-fill block h-full w-full origin-left bg-gradient-to-r from-[#C9A227] to-[#E4C76B]'
                      }
                    />
                  )}
                </span>
              );
            })}
          </div>
          <span className="hidden sm:inline-block ml-2 text-[11px] font-semibold tracking-[0.14em] uppercase text-white/75 truncate">
            {String(activeIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
            <span className="mx-1.5 text-[#C9A227]">·</span>
            {currentSlide?.label}
          </span>
        </div>
      </div>
    </div>
  );
}
