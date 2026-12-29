import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HERO_SLIDES,
  HERO_AUTOPLAY_MS,
  buildHeroSlides,
  getMountedSlideIndices,
  getNextSlideIndex,
  getPrevSlideIndex,
  normalizeSlideIndex,
  shouldAutoAdvance,
} from './heroSlider';

test('HERO_AUTOPLAY_MS is set to 5 seconds', () => {
  assert.equal(HERO_AUTOPLAY_MS, 5000);
});

test('DEFAULT_HERO_SLIDES contains 6 unique luxury slides', () => {
  assert.equal(DEFAULT_HERO_SLIDES.length, 6);
  const ids = new Set(DEFAULT_HERO_SLIDES.map((s) => s.id));
  assert.equal(ids.size, 6);
  for (const slide of DEFAULT_HERO_SLIDES) {
    assert.ok(slide.webpSrc.endsWith('.webp'));
    assert.ok(slide.webpMobileSrc.endsWith('-sm.webp'));
    assert.ok(slide.fallbackSrc.endsWith('.jpg'));
    assert.ok(slide.alt.length > 10);
  }
});

test('buildHeroSlides deduplicates the default hero image URL', () => {
  assert.deepEqual(
    buildHeroSlides('/src/assets/images/hero_modern_residence_1798449069875.jpg'),
    DEFAULT_HERO_SLIDES,
  );
  assert.deepEqual(buildHeroSlides(''), DEFAULT_HERO_SLIDES);
  assert.deepEqual(buildHeroSlides(null), DEFAULT_HERO_SLIDES);
});

test('buildHeroSlides prepends custom admin hero image and keeps 6 slides total', () => {
  const slides = buildHeroSlides('https://cdn.example.com/penthouse.webp');
  assert.equal(slides.length, 6);
  assert.equal(slides[0]?.id, 'featured-custom');
  assert.equal(slides[0]?.fallbackSrc, 'https://cdn.example.com/penthouse.webp');
  assert.equal(slides[1]?.id, DEFAULT_HERO_SLIDES[0]?.id);
});

test('next, previous, and normalize wrap cleanly across boundaries', () => {
  assert.equal(getNextSlideIndex(0, 6), 1);
  assert.equal(getNextSlideIndex(5, 6), 0);
  assert.equal(getPrevSlideIndex(0, 6), 5);
  assert.equal(getPrevSlideIndex(3, 6), 2);
  assert.equal(normalizeSlideIndex(-2, 6), 4);
  assert.equal(normalizeSlideIndex(14, 6), 2);
  assert.equal(normalizeSlideIndex(3, 0), 0);
});

test('getMountedSlideIndices keeps active, previous, and next slide mounted', () => {
  const mounted = getMountedSlideIndices(0, 5, 6);
  assert.deepEqual([...mounted].sort(), [0, 1, 5]);
});

test('shouldAutoAdvance respects hover, hidden tab, reduced motion, and single slide', () => {
  assert.equal(
    shouldAutoAdvance({
      total: 6,
      isHovered: false,
      isPageHidden: false,
      prefersReducedMotion: false,
    }),
    true,
  );
  assert.equal(
    shouldAutoAdvance({
      total: 6,
      isHovered: true,
      isPageHidden: false,
      prefersReducedMotion: false,
    }),
    false,
  );
  assert.equal(
    shouldAutoAdvance({
      total: 6,
      isHovered: false,
      isPageHidden: true,
      prefersReducedMotion: false,
    }),
    false,
  );
  assert.equal(
    shouldAutoAdvance({
      total: 6,
      isHovered: false,
      isPageHidden: false,
      prefersReducedMotion: true,
    }),
    false,
  );
  assert.equal(
    shouldAutoAdvance({
      total: 1,
      isHovered: false,
      isPageHidden: false,
      prefersReducedMotion: false,
    }),
    false,
  );
});
