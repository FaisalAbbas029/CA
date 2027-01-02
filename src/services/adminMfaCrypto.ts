import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const ENCRYPTION_KEY_ENV = 'ADMIN_MFA_ENCRYPTION_KEY';
const SESSION_KEY_ENV = 'ADMIN_MFA_SESSION_KEY';
const SESSION_TTL_SECONDS = 8 * 60 * 60;

export interface AdminMfaSessionClaims {
  uid: string;
  version: number;
  authTime: number;
  issuedAt: number;
  expiresAt: number;
}

function readKey(name: string): Buffer {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} must be configured.`);
  }
  const key = Buffer.from(value, 'base64');
  if (key.length !== 32 || key.toString('base64') !== value) {
    throw new Error(`${name} must be a base64-encoded 32-byte key.`);
  }
  return key;
}

export function validateAdminMfaConfiguration(): void {
  const encryptionKey = readKey(ENCRYPTION_KEY_ENV);
  const sessionKey = readKey(SESSION_KEY_ENV);
  if (encryptionKey.equals(sessionKey)) {
    throw new Error('ADMIN_MFA_ENCRYPTION_KEY and ADMIN_MFA_SESSION_KEY must be different.');
  }
  const initialAdminEmail = process.env['INITIAL_ADMIN_EMAIL']?.trim();
  if (!initialAdminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(initialAdminEmail)) {
    throw new Error('INITIAL_ADMIN_EMAIL must be a valid email address in production.');
  }
}

export function encodeBase32(input: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of input) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function decodeBase32(input: string): Buffer {
  const normalized = input.toUpperCase().replace(/[\s=-]/g, '');
  if (!normalized || !/^[A-Z2-7]+$/.test(normalized)) {
    throw new Error('Invalid base32 value.');
  }
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (const character of normalized) {
    value = (value << 5) | BASE32_ALPHABET.indexOf(character);
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

export function createTotpSecret(): string {
  return encodeBase32(randomBytes(20));
}

export function createTotpProvisioningUri(secret: string, email: string): string {
  const issuer = process.env['ADMIN_MFA_ISSUER']?.trim() || 'CHAUDHARY AZHAR UNIPESSOAL LDA';
  const label = encodeURIComponent(`${issuer}:${email}`);
  const parameters = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
  return `otpauth://totp/${label}?${parameters.toString()}`;
}

function hotp(secret: string, counter: number): string {
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac('sha1', decodeBase32(secret)).update(counterBuffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

export function totpCounterForCode(
  secret: string,
  code: string,
  now = Date.now(),
  lastAcceptedCounter = -1,
): number | null {
  if (!/^\d{6}$/.test(code)) {
    return null;
  }
  const currentCounter = Math.floor(now / 30_000);
  for (const counter of [currentCounter - 1, currentCounter, currentCounter + 1]) {
    if (counter <= lastAcceptedCounter || counter < 0) {
      continue;
    }
    const expected = Buffer.from(hotp(secret, counter));
    const actual = Buffer.from(code);
    if (expected.length === actual.length && timingSafeEqual(expected, actual)) {
      return counter;
    }
  }
  return null;
}

export function encryptTotpSecret(secret: string, key = readKey(ENCRYPTION_KEY_ENV)): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString('base64url')}.${tag.toString('base64url')}.${ciphertext.toString('base64url')}`;
}

export function decryptTotpSecret(
  encrypted: string,
  key = readKey(ENCRYPTION_KEY_ENV),
): string {
  const [version, ivText, tagText, ciphertextText, extra] = encrypted.split('.');
  if (version !== 'v1' || !ivText || !tagText || !ciphertextText || extra !== undefined) {
    throw new Error('Invalid encrypted TOTP secret.');
  }
  const iv = Buffer.from(ivText, 'base64url');
  const tag = Buffer.from(tagText, 'base64url');
  if (iv.length !== 12 || tag.length !== 16) {
    throw new Error('Invalid encrypted TOTP secret.');
  }
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextText, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}

export function createRecoveryCodes(count = 10): string[] {
  return Array.from({ length: count }, () => {
    const raw = randomBytes(12).toString('hex').toUpperCase();
    return `${raw.slice(0, 6)}-${raw.slice(6, 12)}-${raw.slice(12, 18)}-${raw.slice(18, 24)}`;
  });
}

export function hashRecoveryCode(
  code: string,
  key = readKey(ENCRYPTION_KEY_ENV),
): string | null {
  const normalized = code.toUpperCase().replace(/[\s-]/g, '');
  if (!/^[0-9A-F]{24}$/.test(normalized)) {
    return null;
  }
  return createHmac('sha256', key).update('admin-recovery-v1:').update(normalized).digest('hex');
}

export function createEnrollmentToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashEnrollmentToken(token: string): string {
  return createHmac('sha256', readKey(SESSION_KEY_ENV))
    .update('admin-enrollment-v1:')
    .update(token)
    .digest('hex');
}

export function createAdminMfaSession(
  uid: string,
  version: number,
  authTime: number,
  now = Date.now(),
): string {
  const issuedAt = Math.floor(now / 1000);
  const claims: AdminMfaSessionClaims = {
    uid,
    version,
    authTime,
    issuedAt,
    expiresAt: issuedAt + SESSION_TTL_SECONDS,
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const signature = createHmac('sha256', readKey(SESSION_KEY_ENV))
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

export function verifyAdminMfaSession(
  token: string,
  expectedUid: string,
  expectedVersion: number,
  expectedAuthTime: number,
  now = Date.now(),
): boolean {
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra !== undefined) {
    return false;
  }
  const expectedSignature = createHmac('sha256', readKey(SESSION_KEY_ENV))
    .update(payload)
    .digest();
  const receivedSignature = Buffer.from(signature, 'base64url');
  if (
    expectedSignature.length !== receivedSignature.length ||
    !timingSafeEqual(expectedSignature, receivedSignature)
  ) {
    return false;
  }

  let claims: unknown;
  try {
    claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return false;
  }
  if (!claims || typeof claims !== 'object') {
    return false;
  }
  const candidate = claims as Partial<AdminMfaSessionClaims>;
  const nowSeconds = Math.floor(now / 1000);
  return (
    candidate.uid === expectedUid &&
    candidate.version === expectedVersion &&
    candidate.authTime === expectedAuthTime &&
    typeof candidate.issuedAt === 'number' &&
    candidate.issuedAt <= nowSeconds + 60 &&
    typeof candidate.expiresAt === 'number' &&
    candidate.expiresAt > nowSeconds &&
    candidate.expiresAt - candidate.issuedAt <= SESSION_TTL_SECONDS
  );
}
