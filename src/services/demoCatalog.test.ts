import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDemoCategories,
  getDemoLocations,
  getDemoAgents,
  getDemoAgent,
  getDemoProperties,
  getDemoProperty,
  getFeaturedDemoProperties,
  getSimilarDemoProperties,
  isDemoModeEnabled,
} from './demoCatalog';

test('demo mode requires the explicit true value', () => {
  const original = process.env['DEMO_MODE'];
  const originalNodeEnv = process.env['NODE_ENV'];
  try {
    process.env['DEMO_MODE'] = 'true';
    assert.equal(isDemoModeEnabled(), true);
    process.env['DEMO_MODE'] = '1';
    assert.equal(isDemoModeEnabled(), false);
    process.env['DEMO_MODE'] = 'TRUE';
    assert.equal(isDemoModeEnabled(), false);
    process.env['DEMO_MODE'] = 'false';
    assert.equal(isDemoModeEnabled(), false);
    delete process.env['DEMO_MODE'];
    process.env['NODE_ENV'] = 'production';
    assert.equal(isDemoModeEnabled(), true);
    process.env['DEMO_MODE'] = 'false';
    assert.equal(isDemoModeEnabled(), false);
  } finally {
    if (original === undefined) delete process.env['DEMO_MODE'];
    else process.env['DEMO_MODE'] = original;
    if (originalNodeEnv === undefined) delete process.env['NODE_ENV'];
    else process.env['NODE_ENV'] = originalNodeEnv;
  }
});

test('demo catalog metadata counts match the sample inventory', () => {
  const categories = getDemoCategories();
  const locations = getDemoLocations();
  const agents = getDemoAgents();
  assert.equal(categories.reduce((sum, category) => sum + (category.propertyCount ?? 0), 0), 12);
  assert.equal(locations.reduce((sum, location) => sum + (location.propertyCount ?? 0), 0), 12);
  assert.deepEqual(
    agents.map((agent) => [agent.displayName, agent.designation]),
    [
      ['MEMONA', 'GESTORA DE OPERAÇÕES'],
      ['KAINAT', 'ASSISTENTE ADMINISTRATIVA'],
    ],
  );
  assert.equal(getDemoAgent('memona')?.phone, null);
  assert.equal(getDemoAgent('memona')?.whatsapp, null);
  assert.equal(getDemoAgent('kainat')?.whatsapp, '+351 920 521 314');
  assert.deepEqual(categories.map((category) => category.name), [
    'Villa',
    'Apartment',
    'Commercial Property',
  ]);
  assert.ok(locations.some((location) => location.isPopular && location.propertyCount));
});

test('demo listing filters combine location, type, price, rooms, and category', () => {
  const result = getDemoProperties({
    location: 'cascais-centre',
    listingType: 'sale',
    minPrice: '2000000',
    bedrooms: '4',
    category: 'villa',
  });

  assert.equal(result.total, 1);
  assert.equal(result.properties[0]?.slug, 'cascais-coastal-villa');
  assert.equal(result.properties[0]?.categorySlug, 'villa');
  assert.equal(result.demoMode, true);
});

test('demo search supports Lisbon aliases, featured filters, and pagination', () => {
  const lisbon = getDemoProperties({ q: 'Lisbon', pageSize: '2', sort: 'price_asc' });
  assert.ok(lisbon.total > 2);
  assert.equal(lisbon.pageSize, 2);
  assert.equal(lisbon.properties.length, 2);
  assert.equal(lisbon.totalPages, Math.ceil(lisbon.total / 2));
  assert.ok(Number(lisbon.properties[0]?.price) <= Number(lisbon.properties[1]?.price));

  const featured = getFeaturedDemoProperties('6');
  assert.equal(featured.properties.length, 6);
  assert.ok(featured.properties.every((property) => property.isFeatured && property.isDemo));
});

test('demo property details resolve slugs and isolate related fixtures', () => {
  const property = getDemoProperty('restored-principe-real-townhouse');
  assert.ok(property);
  assert.equal(getDemoProperty(String(property.id))?.slug, property.slug);
  assert.equal(property.isVerified, false);
  assert.ok(property.images?.every((image) => image.url.startsWith('/assets/hero/')));
  const apartment = getDemoProperty('alfama-river-view-apartment');
  assert.ok(apartment);
  assert.ok(
    getSimilarDemoProperties(apartment).every(
      (similar) => similar.slug !== apartment.slug && similar.categoryId === apartment.categoryId,
    ),
  );
});
