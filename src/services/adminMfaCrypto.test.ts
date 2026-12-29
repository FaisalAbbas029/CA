import { randomBytes } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAdminMfaSession,
  createEnrollmentToken,
  createRecoveryCodes,
  decodeBase32,
  decryptTotpSecret,
  encodeBase32,
  encryptTotpSecret,
  hashEnrollmentToken,
  hashRecoveryCode,
  totpCounterForCode,
  validateAdminMfaConfiguration,
  verifyAdminMfaSession,
} from './adminMfaCrypto';

process.env['ADMIN_MFA_ENCRYPTION_KEY'] = randomBytes(32).toString('base64');
process.env['ADMIN_MFA_SESSION_KEY'] = randomBytes(32).toString('base64');

test('base32 encoding round-trips random TOTP seed material', () => {
  const source = randomBytes(20);
  assert.deepEqual(decodeBase32(encodeBase32(source)), source);
});

test('TOTP verification matches RFC 6238 and rejects replayed or malformed codes', () => {
  const rfcSecret = encodeBase32(Buffer.from('12345678901234567890'));
  assert.equal(totpCounterForCode(rfcSecret, '287082', 59_000), 1);
  assert.equal(totpCounterForCode(rfcSecret, '287082', 59_000, 1), null);
  assert.equal(totpCounterForCode(rfcSecret, '28708', 59_000), null);
  assert.equal(totpCounterForCode(rfcSecret, 'ABCDEF', 59_000), null);
});

test('TOTP secret encryption authenticates ciphertext and round-trips', () => {
  const key = randomBytes(32);
  const encrypted = encryptTotpSecret('JBSWY3DPEHPK3PXP', key);
  assert.notEqual(encrypted, 'JBSWY3DPEHPK3PXP');
  assert.equal(decryptTotpSecret(encrypted, key), 'JBSWY3DPEHPK3PXP');

  const fields = encrypted.split('.');
  fields[2] = Buffer.alloc(16).toString('base64url');
  assert.throws(() => decryptTotpSecret(fields.join('.'), key));
});

test('recovery codes are high entropy and are stored as keyed hashes', () => {
  const key = randomBytes(32);
  const codes = createRecoveryCodes();
  assert.equal(codes.length, 10);
  assert.ok(codes.every((code) => /^[0-9A-F]{6}(-[0-9A-F]{6}){3}$/.test(code)));
  assert.notEqual(hashRecoveryCode(codes[0], key), codes[0]);
  assert.equal(hashRecoveryCode(codes[0].toLowerCase(), key), hashRecoveryCode(codes[0], key));
  assert.equal(hashRecoveryCode('not-a-recovery-code', key), null);
});

test('enrollment tokens are hashed before persistence', () => {
  const token = createEnrollmentToken();
  assert.equal(token.length, 43);
  assert.notEqual(hashEnrollmentToken(token), token);
  assert.notEqual(hashEnrollmentToken(token), hashEnrollmentToken(createEnrollmentToken()));
});

test('signed admin sessions bind identity, MFA version, Firebase session, and expiry', () => {
  const now = 1_800_000_000_000;
  const token = createAdminMfaSession('firebase-uid', 4, 900, now);
  assert.equal(verifyAdminMfaSession(token, 'firebase-uid', 4, 900, now), true);
  assert.equal(verifyAdminMfaSession(token, 'other-uid', 4, 900, now), false);
  assert.equal(verifyAdminMfaSession(token, 'firebase-uid', 5, 900, now), false);
  assert.equal(verifyAdminMfaSession(token, 'firebase-uid', 4, 901, now), false);
  assert.equal(verifyAdminMfaSession(token, 'firebase-uid', 4, 900, now + 8 * 60 * 60 * 1000), false);
  assert.equal(verifyAdminMfaSession(`${token}x`, 'firebase-uid', 4, 900, now), false);
});

test('production MFA configuration requires explicit independent keys and bootstrap identity', () => {
  const previousEncryptionKey = process.env['ADMIN_MFA_ENCRYPTION_KEY'];
  const previousSessionKey = process.env['ADMIN_MFA_SESSION_KEY'];
  const previousInitialAdmin = process.env['INITIAL_ADMIN_EMAIL'];
  try {
    const encryptionKey = randomBytes(32).toString('base64');
    process.env['ADMIN_MFA_ENCRYPTION_KEY'] = encryptionKey;
    process.env['ADMIN_MFA_SESSION_KEY'] = randomBytes(32).toString('base64');
    process.env['INITIAL_ADMIN_EMAIL'] = 'owner@example.test';
    assert.doesNotThrow(validateAdminMfaConfiguration);

    process.env['ADMIN_MFA_SESSION_KEY'] = encryptionKey;
    assert.throws(validateAdminMfaConfiguration);
    process.env['ADMIN_MFA_SESSION_KEY'] = randomBytes(32).toString('base64');
    delete process.env['INITIAL_ADMIN_EMAIL'];
    assert.throws(validateAdminMfaConfiguration);
  } finally {
    if (previousEncryptionKey === undefined) delete process.env['ADMIN_MFA_ENCRYPTION_KEY'];
    else process.env['ADMIN_MFA_ENCRYPTION_KEY'] = previousEncryptionKey;
    if (previousSessionKey === undefined) delete process.env['ADMIN_MFA_SESSION_KEY'];
    else process.env['ADMIN_MFA_SESSION_KEY'] = previousSessionKey;
    if (previousInitialAdmin === undefined) delete process.env['INITIAL_ADMIN_EMAIL'];
    else process.env['INITIAL_ADMIN_EMAIL'] = previousInitialAdmin;
  }
});
