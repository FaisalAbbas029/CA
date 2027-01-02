import test from 'node:test';
import assert from 'node:assert/strict';
import { getPublicPropertyCategory } from './propertyCategories';

test('legacy residential and commercial category slugs map to the three public categories', () => {
  assert.equal(getPublicPropertyCategory('townhouse')?.slug, 'villa');
  assert.equal(getPublicPropertyCategory('PENTHOUSE')?.slug, 'villa');
  assert.equal(getPublicPropertyCategory('apartments')?.slug, 'apartment');
  assert.equal(getPublicPropertyCategory('office')?.slug, 'commercial-property');
  assert.equal(getPublicPropertyCategory('land'), null);
});
