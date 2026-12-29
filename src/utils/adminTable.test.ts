import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getVisiblePageNumbers,
  matchesSearchQuery,
  paginateItems,
} from './adminTable';

test('paginateItems slices accurately and clamps out-of-range pages', () => {
  const data = Array.from({ length: 23 }, (_, i) => `row-${i + 1}`);
  const p1 = paginateItems(data, 1, 10);
  assert.equal(p1.page, 1);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.startIndex, 1);
  assert.equal(p1.endIndex, 10);
  assert.equal(p1.items.length, 10);
  assert.equal(p1.items[0], 'row-1');

  const pOverflow = paginateItems(data, 99, 10);
  assert.equal(pOverflow.page, 3);
  assert.equal(pOverflow.startIndex, 21);
  assert.equal(pOverflow.endIndex, 23);
  assert.deepEqual(pOverflow.items, ['row-21', 'row-22', 'row-23']);

  const empty = paginateItems([], 2, 10);
  assert.equal(empty.page, 1);
  assert.equal(empty.totalPages, 1);
  assert.equal(empty.startIndex, 0);
  assert.equal(empty.endIndex, 0);
});

test('matchesSearchQuery handles case-insensitivity, blanks, and null fields', () => {
  assert.equal(matchesSearchQuery('', ['Alpha']), true);
  assert.equal(matchesSearchQuery('   ', [null]), true);
  assert.equal(matchesSearchQuery('lisboa', [null, 'Avenida, Lisboa', 123]), true);
  assert.equal(matchesSearchQuery('AE-1002', ['Villa', 'AE-1002']), true);
  assert.equal(matchesSearchQuery('porto', ['Lisboa', undefined]), false);
});

test('getVisiblePageNumbers builds centered bounded page windows', () => {
  assert.deepEqual(getVisiblePageNumbers(1, 1), [1]);
  assert.deepEqual(getVisiblePageNumbers(1, 3, 5), [1, 2, 3]);
  assert.deepEqual(getVisiblePageNumbers(1, 10, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(getVisiblePageNumbers(5, 10, 5), [3, 4, 5, 6, 7]);
  assert.deepEqual(getVisiblePageNumbers(10, 10, 5), [6, 7, 8, 9, 10]);
});
