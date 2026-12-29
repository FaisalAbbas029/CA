import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppUrl,
  calculateMortgage,
  escapeLikePattern,
  escapeXml,
  formatCurrency,
  getInitials,
  isSafeHttpUrl,
  parsePositiveIntId,
  slugify,
  statusLabel,
} from './propertyMath';

test('calculateMortgage computes standard 30-year fixed loan accurately', () => {
  const res = calculateMortgage(1000000, 20, 6, 30);
  assert.equal(res.downPaymentAmount, 200000);
  assert.equal(res.loanAmount, 800000);
  assert.equal(res.monthlyPayment, 4796);
  assert.equal(res.totalPayment, 200000 + 4796 * 360);
});

test('calculateMortgage handles zero interest rate cleanly', () => {
  const res = calculateMortgage(240000, 0, 0, 20);
  assert.equal(res.loanAmount, 240000);
  assert.equal(res.monthlyPayment, 1000);
  assert.equal(res.totalInterest, 0);
});

test('formatCurrency formats USD cleanly', () => {
  assert.equal(formatCurrency(1250000, 'USD'), '$1,250,000');
  assert.equal(formatCurrency('850000', 'USD'), '$850,000');
});

test('slugify normalizes titles safely', () => {
  assert.equal(slugify('Harbor View Villa & Terrace!'), 'harbor-view-villa-terrace');
  assert.equal(slugify('   '), 'listing');
});

test('isSafeHttpUrl blocks javascript and data schemes', () => {
  assert.equal(isSafeHttpUrl('https://example.com/photo.jpg'), true);
  assert.equal(isSafeHttpUrl('/src/assets/images/hero.jpg'), true);
  assert.equal(isSafeHttpUrl('//evil.example/x'), false);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
});

test('buildWhatsAppUrl sanitizes phone numbers', () => {
  const url = buildWhatsAppUrl('+1 (415) 555-0192', 'Interested in CA-1001');
  assert.ok(url?.startsWith('https://wa.me/14155550192?text='));
  assert.equal(buildWhatsAppUrl('123', 'Hello'), null);
});

test('statusLabel and getInitials format cleanly', () => {
  assert.equal(statusLabel('pending'), 'Pending Review');
  assert.equal(statusLabel('semi_furnished'), 'Semi-Furnished');
  assert.equal(getInitials('Claire Bennett'), 'CB');
  assert.equal(getInitials(''), 'CA');
});

test('parsePositiveIntId accepts positive safe integers only', () => {
  assert.equal(parsePositiveIntId('42'), 42);
  assert.equal(parsePositiveIntId('0'), null);
  assert.equal(parsePositiveIntId('-5'), null);
  assert.equal(parsePositiveIntId('12abc'), null);
  assert.equal(parsePositiveIntId('3.14'), null);
  assert.equal(parsePositiveIntId(undefined), null);
});

test('escapeLikePattern escapes SQL LIKE wildcards', () => {
  assert.equal(escapeLikePattern('100%_test\\path'), '100\\%\\_test\\\\path');
  assert.equal(escapeLikePattern('Lisboa'), 'Lisboa');
});

test('escapeXml encodes special XML characters', () => {
  assert.equal(
    escapeXml('<loc>"https://a.test/?x=1&y=2"</loc>'),
    '&lt;loc&gt;&quot;https://a.test/?x=1&amp;y=2&quot;&lt;/loc&gt;',
  );
});
