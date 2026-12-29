import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowUp } from 'lucide-react';

type RevealVariant = 'fade-up' | 'fade-in' | 'slide-left' | 'slide-right';

interface RevealProps {
  children: ReactNode;
  variant?: RevealVariant;
  delayMs?: number;
  className?: string;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Scroll-triggered reveal using IntersectionObserver.
 * Triggers once per mount, cleans up observer cleanly, uses GPU-only transform & opacity.
 */
export function Reveal({
  children,
  variant = 'fade-up',
  delayMs = 0,
  className = '',
}: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -36px 0px' },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  const hiddenTransform =
    variant === 'fade-up'
      ? 'translate-y-5'
      : variant === 'slide-left'
        ? 'translate-x-6'
        : variant === 'slide-right'
          ? '-translate-x-6'
          : 'translate-y-0';

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: visible && delayMs > 0 ? `${delayMs}ms` : '0ms',
        transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`transition-[opacity,transform] duration-700 will-change-transform ${
        visible ? 'opacity-100 translate-x-0 translate-y-0' : `opacity-0 ${hiddenTransform}`
      } ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Smooth ease-out count-up animation for real numeric metrics.
 */
export function AnimatedCounter({
  value,
  durationMs = 750,
  className = '',
}: {
  value: number;
  durationMs?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [display, setDisplay] = useState<number>(() => (prefersReducedMotion() ? value : 0));
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setStarted(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!started) return;
    if (prefersReducedMotion() || value <= 0) {
      setDisplay(value);
      return;
    }

    let raf = 0;
    const start = performance.now();
    const from = 0;
    const delta = value - from;

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + delta * eased));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [started, value, durationMs]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {display.toLocaleString()}
    </span>
  );
}

/**
 * Subtle route transition wrapper that scrolls to top on pathname change.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const location = useLocation();

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [location.pathname, location.hash]);

  return (
    <div key={location.pathname} className="anim-fade-in">
      {children}
    </div>
  );
}

/**
 * Refined floating back-to-top button appearing after scrolling past 420px.
 */
export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 420);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleClick = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Scroll back to top"
      className={`fixed bottom-5 left-5 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-[#C9A227]/50 bg-[#111111]/95 text-[#E4C76B] shadow-lg backdrop-blur-sm cursor-pointer hover:bg-[#C9A227] hover:text-[#111111] transition-[opacity,transform,background-color,color] duration-300 ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
    >
      <ArrowUp className="h-4 w-4" />
    </button>
  );
}

/**
 * Shimmer skeleton matching PropertyCard proportions to prevent layout shift.
 */
export function PropertyCardSkeleton({ view = 'grid' }: { view?: 'grid' | 'list' }) {
  if (view === 'list') {
    return (
      <div className="flex flex-col overflow-hidden rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] sm:flex-row">
        <div className="h-56 w-full shrink-0 skeleton-shimmer sm:h-auto sm:w-72" />
        <div className="flex-1 p-5 space-y-3">
          <div className="h-3 w-1/3 rounded skeleton-shimmer" />
          <div className="h-5 w-2/3 rounded skeleton-shimmer" />
          <div className="h-4 w-1/2 rounded skeleton-shimmer" />
          <div className="h-10 w-full rounded skeleton-shimmer" />
          <div className="pt-4 border-t border-[#EAEAEA] flex justify-between">
            <div className="h-4 w-1/3 rounded skeleton-shimmer" />
            <div className="h-8 w-24 rounded skeleton-shimmer" />
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-[#EAEAEA] bg-[#FFFFFF]">
      <div className="aspect-[4/3] w-full skeleton-shimmer" />
      <div className="flex flex-1 flex-col p-5 space-y-3">
        <div className="h-3 w-1/2 rounded skeleton-shimmer" />
        <div className="h-5 w-4/5 rounded skeleton-shimmer" />
        <div className="h-3.5 w-3/5 rounded skeleton-shimmer" />
        <div className="h-4 w-2/3 rounded skeleton-shimmer mt-2" />
        <div className="mt-auto pt-4 border-t border-[#EAEAEA] flex justify-between items-center">
          <div className="h-5 w-24 rounded skeleton-shimmer" />
          <div className="h-3.5 w-16 rounded skeleton-shimmer" />
        </div>
      </div>
    </div>
  );
}
