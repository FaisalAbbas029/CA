import { timingSafeEqual } from 'node:crypto';
import { and, eq, gt, isNotNull, isNull, lt, lte, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import QRCode from 'qrcode';
import { z } from 'zod';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import {
  ADMIN_MFA_ENROLLMENT_COOKIE,
  ADMIN_MFA_SESSION_COOKIE,
  clearAdminMfaEnrollmentCookie,
  clearAdminMfaSessionCookie,
  readRequestCookie,
  setAdminMfaEnrollmentCookie,
  setAdminMfaSessionCookie,
} from '../middleware/adminMfa.ts';
import { requireAuth, requireRoles, type AuthRequest } from '../middleware/auth.ts';
import {
  createAdminMfaSession,
  createEnrollmentToken,
  createRecoveryCodes,
  createTotpProvisioningUri,
  createTotpSecret,
  decryptTotpSecret,
  encryptTotpSecret,
  hashEnrollmentToken,
  hashRecoveryCode,
  totpCounterForCode,
  verifyAdminMfaSession,
} from '../services/adminMfaCrypto.ts';

export const adminMfaRoutes = Router();

const adminIdentity = [requireAuth, requireRoles('super_admin', 'admin')];
const challengeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many security code attempts. Please try again later.' },
});
const otpSchema = z.object({ code: z.string().regex(/^\d{6}$/) });
const recoverySchema = z.object({ code: z.string().trim().min(1).max(64) });
const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_MINUTES = 15;
const ENROLLMENT_WINDOW_MS = 10 * 60 * 1000;

function isLocked(lockedUntil: Date | null): boolean {
  return lockedUntil != null && lockedUntil.getTime() > Date.now();
}

function matchesHash(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

function enrollmentTokenFor(req: AuthRequest): string | null {
  return readRequestCookie(req.headers.cookie, ADMIN_MFA_ENROLLMENT_COOKIE);
}

async function getMfaRecord(userId: number) {
  const [record] = await db
    .select({
      id: users.id,
      email: users.email,
      secretEncrypted: users.adminMfaSecretEncrypted,
      enabledAt: users.adminMfaEnabledAt,
      setupSecretEncrypted: users.adminMfaSetupSecretEncrypted,
      setupTokenHash: users.adminMfaSetupTokenHash,
      setupQrIssuedAt: users.adminMfaSetupQrIssuedAt,
      setupExpiresAt: users.adminMfaSetupExpiresAt,
      lastCounter: users.adminMfaLastCounter,
      lockedUntil: users.adminMfaLockedUntil,
      sessionVersion: users.adminMfaSessionVersion,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return record;
}

async function recordFailedAttempt(userId: number): Promise<void> {
  await db
    .update(users)
    .set({
      adminMfaFailedAttempts: sql`CASE
        WHEN ${users.adminMfaLockedUntil} IS NOT NULL AND ${users.adminMfaLockedUntil} <= now()
          THEN 1
        ELSE ${users.adminMfaFailedAttempts} + 1
      END`,
      adminMfaLockedUntil: sql`CASE
        WHEN ${users.adminMfaLockedUntil} IS NOT NULL AND ${users.adminMfaLockedUntil} <= now()
          THEN NULL
        WHEN ${users.adminMfaFailedAttempts} + 1 >= ${LOCKOUT_THRESHOLD}
          THEN now() + (${LOCKOUT_MINUTES} * interval '1 minute')
        ELSE ${users.adminMfaLockedUntil}
      END`,
    })
    .where(eq(users.id, userId));
}

async function expirePendingEnrollment(userId: number, now = new Date()): Promise<void> {
  await db
    .update(users)
    .set({
      adminMfaSetupSecretEncrypted: null,
      adminMfaSetupTokenHash: null,
      adminMfaSetupQrIssuedAt: null,
      adminMfaSetupExpiresAt: null,
    })
    .where(
      and(
        eq(users.id, userId),
        isNull(users.adminMfaEnabledAt),
        lte(users.adminMfaSetupExpiresAt, now),
      ),
    );
}

function issueMfaSession(req: AuthRequest, res: Parameters<typeof setAdminMfaSessionCookie>[0], version: number) {
  const authTime = req.firebaseUser?.auth_time;
  if (typeof authTime !== 'number') {
    throw new Error('Verified Firebase authentication time is unavailable.');
  }
  const token = createAdminMfaSession(req.appUser!.uid, version, authTime);
  setAdminMfaSessionCookie(res, token);
}

function setupCookieIsValid(
  req: AuthRequest,
  record: NonNullable<Awaited<ReturnType<typeof getMfaRecord>>>,
): boolean {
  const token = enrollmentTokenFor(req);
  if (!token || !record.setupTokenHash) return false;
  return matchesHash(hashEnrollmentToken(token), record.setupTokenHash);
}

adminMfaRoutes.post('/session/logout', requireAuth, async (req: AuthRequest, res) => {
  clearAdminMfaSessionCookie(res);
  clearAdminMfaEnrollmentCookie(res);
  if (['super_admin', 'admin'].includes(req.appUser!.role)) {
    try {
      await db
        .update(users)
        .set({ adminMfaSessionVersion: sql`${users.adminMfaSessionVersion} + 1` })
        .where(eq(users.id, req.appUser!.id));
    } catch {
      console.error('Admin MFA session revocation failed.');
      res.status(503).json({ error: 'Unable to revoke all administrator sessions.' });
      return;
    }
  }
  res.status(204).end();
});

adminMfaRoutes.get('/status', ...adminIdentity, async (req: AuthRequest, res) => {
  try {
    const record = await getMfaRecord(req.appUser!.id);
    if (!record) {
      res.status(404).json({ error: 'Administrator account not found.' });
      return;
    }
    if (!record.enabledAt && record.setupExpiresAt && record.setupExpiresAt <= new Date()) {
      await expirePendingEnrollment(record.id);
      clearAdminMfaEnrollmentCookie(res);
    }
    const authTime = req.firebaseUser?.auth_time;
    const sessionToken = readRequestCookie(req.headers.cookie, ADMIN_MFA_SESSION_COOKIE);
    const verified =
      Boolean(record.enabledAt) &&
      Boolean(sessionToken) &&
      typeof authTime === 'number' &&
      verifyAdminMfaSession(sessionToken!, req.appUser!.uid, record.sessionVersion, authTime);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ enabled: Boolean(record.enabledAt), verified });
  } catch {
    console.error('Admin MFA status lookup failed.');
    res.status(503).json({ error: 'Unable to verify administrator security status.' });
  }
});

adminMfaRoutes.post('/setup', ...adminIdentity, challengeLimiter, async (req: AuthRequest, res) => {
  try {
    const record = await getMfaRecord(req.appUser!.id);
    if (!record) {
      res.status(404).json({ error: 'Administrator account not found.' });
      return;
    }
    if (record.enabledAt) {
      res.status(409).json({ error: 'An authenticator is already enrolled.' });
      return;
    }
    if (isLocked(record.lockedUntil)) {
      res.status(423).json({ error: 'Authenticator enrollment is temporarily locked.' });
      return;
    }

    const secret = createTotpSecret();
    const token = createEnrollmentToken();
    const now = new Date();
    const [started] = await db
      .update(users)
      .set({
        adminMfaSecretEncrypted: null,
        adminMfaRecoveryCodeHashes: [],
        adminMfaLastCounter: null,
        adminMfaSetupSecretEncrypted: encryptTotpSecret(secret),
        adminMfaSetupTokenHash: hashEnrollmentToken(token),
        adminMfaSetupQrIssuedAt: null,
        adminMfaSetupExpiresAt: new Date(now.getTime() + ENROLLMENT_WINDOW_MS),
        adminMfaSessionVersion: sql`${users.adminMfaSessionVersion} + 1`,
      })
      .where(and(eq(users.id, record.id), isNull(users.adminMfaEnabledAt)))
      .returning({ id: users.id });
    if (!started) {
      res.status(409).json({ error: 'Authenticator enrollment state changed. Please try again.' });
      return;
    }

    clearAdminMfaSessionCookie(res);
    setAdminMfaEnrollmentCookie(res, token);
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json({ setupRequired: true, expiresInSeconds: ENROLLMENT_WINDOW_MS / 1000 });
  } catch {
    console.error('Admin MFA enrollment initialization failed.');
    res.status(503).json({ error: 'Unable to start authenticator enrollment.' });
  }
});

adminMfaRoutes.get('/setup/qr', ...adminIdentity, async (req: AuthRequest, res) => {
  try {
    const record = await getMfaRecord(req.appUser!.id);
    const now = new Date();
    if (record?.setupExpiresAt && record.setupExpiresAt <= now && !record.enabledAt) {
      await expirePendingEnrollment(record.id, now);
      clearAdminMfaEnrollmentCookie(res);
      res.status(410).json({ error: 'This enrollment session expired. Start again.' });
      return;
    }
    if (
      !record ||
      record.enabledAt ||
      !record.setupSecretEncrypted ||
      !record.setupExpiresAt ||
      record.setupExpiresAt <= now ||
      record.setupQrIssuedAt ||
      !setupCookieIsValid(req, record)
    ) {
      res.status(410).json({ error: 'This enrollment session is no longer available. Start again.' });
      return;
    }

    const secret = decryptTotpSecret(record.setupSecretEncrypted);
    const uri = createTotpProvisioningUri(secret, record.email);
    const svg = await QRCode.toString(uri, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 2,
      color: { dark: '#111111', light: '#FFFFFF' },
    });
    const [claimed] = await db
      .update(users)
      .set({ adminMfaSetupQrIssuedAt: now })
      .where(
        and(
          eq(users.id, record.id),
          eq(users.adminMfaSetupTokenHash, record.setupTokenHash!),
          isNull(users.adminMfaSetupQrIssuedAt),
          isNull(users.adminMfaEnabledAt),
          gt(users.adminMfaSetupExpiresAt, now),
        ),
      )
      .returning({ id: users.id });
    if (!claimed) {
      res.status(410).json({ error: 'This enrollment QR code has already been issued or expired.' });
      return;
    }

    clearAdminMfaSessionCookie(res);
    res.setHeader('Cache-Control', 'no-store, private');
    res.type('image/svg+xml').send(svg);
  } catch {
    console.error('Admin MFA enrollment QR generation failed.');
    res.status(503).json({ error: 'Unable to create the authenticator QR code.' });
  }
});

adminMfaRoutes.post(
  '/setup/verify',
  ...adminIdentity,
  challengeLimiter,
  async (req: AuthRequest, res) => {
    const parsed = otpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid six-digit authenticator code.' });
      return;
    }

    try {
      const record = await getMfaRecord(req.appUser!.id);
      const now = new Date();
      if (record?.setupExpiresAt && record.setupExpiresAt <= now && !record.enabledAt) {
        await expirePendingEnrollment(record.id, now);
        clearAdminMfaEnrollmentCookie(res);
        res.status(410).json({ error: 'This enrollment session expired. Start again.' });
        return;
      }
      if (
        !record ||
        record.enabledAt ||
        !record.setupSecretEncrypted ||
        !record.setupExpiresAt ||
        record.setupExpiresAt <= now ||
        !record.setupQrIssuedAt ||
        !setupCookieIsValid(req, record)
      ) {
        clearAdminMfaEnrollmentCookie(res);
        res.status(410).json({ error: 'This enrollment session has expired. Start again.' });
        return;
      }
      if (isLocked(record.lockedUntil)) {
        res.status(423).json({ error: 'Authenticator verification is temporarily locked.' });
        return;
      }

      const secret = decryptTotpSecret(record.setupSecretEncrypted);
      const counter = totpCounterForCode(secret, parsed.data.code);
      if (counter === null) {
        await recordFailedAttempt(record.id);
        res.status(401).json({ error: 'The authenticator code is invalid or expired.' });
        return;
      }

      const recoveryCodes = createRecoveryCodes();
      const recoveryCodeHashes = recoveryCodes.map((code) => {
        const hash = hashRecoveryCode(code);
        if (!hash) throw new Error('Generated recovery code was invalid.');
        return hash;
      });
      const [enabled] = await db
        .update(users)
        .set({
          adminMfaSecretEncrypted: record.setupSecretEncrypted,
          adminMfaEnabledAt: now,
          adminMfaSetupSecretEncrypted: null,
          adminMfaSetupTokenHash: null,
          adminMfaSetupQrIssuedAt: null,
          adminMfaSetupExpiresAt: null,
          adminMfaRecoveryCodeHashes: recoveryCodeHashes,
          adminMfaLastCounter: counter,
          adminMfaFailedAttempts: 0,
          adminMfaLockedUntil: null,
          adminMfaSessionVersion: sql`${users.adminMfaSessionVersion} + 1`,
        })
        .where(
          and(
            eq(users.id, record.id),
            eq(users.adminMfaSetupTokenHash, record.setupTokenHash!),
            eq(users.adminMfaSetupQrIssuedAt, record.setupQrIssuedAt),
            isNull(users.adminMfaEnabledAt),
            gt(users.adminMfaSetupExpiresAt, now),
          ),
        )
        .returning({ sessionVersion: users.adminMfaSessionVersion });

      if (!enabled) {
        clearAdminMfaEnrollmentCookie(res);
        res.status(410).json({ error: 'This enrollment session is no longer valid. Start again.' });
        return;
      }

      clearAdminMfaEnrollmentCookie(res);
      issueMfaSession(req, res, enabled.sessionVersion);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ verified: true, recoveryCodes });
    } catch {
      console.error('Admin MFA enrollment verification failed.');
      res.status(503).json({ error: 'Unable to complete authenticator enrollment.' });
    }
  },
);

adminMfaRoutes.post('/verify', ...adminIdentity, challengeLimiter, async (req: AuthRequest, res) => {
  const parsed = otpSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid six-digit authenticator code.' });
    return;
  }

  try {
    const record = await getMfaRecord(req.appUser!.id);
    if (!record?.enabledAt || !record.secretEncrypted) {
      res.status(409).json({ error: 'Authenticator enrollment is required.' });
      return;
    }
    if (isLocked(record.lockedUntil)) {
      res.status(423).json({ error: 'Authenticator verification is temporarily locked.' });
      return;
    }

    const secret = decryptTotpSecret(record.secretEncrypted);
    const counter = totpCounterForCode(
      secret,
      parsed.data.code,
      Date.now(),
      record.lastCounter ?? -1,
    );
    if (counter === null) {
      await recordFailedAttempt(record.id);
      res.status(401).json({ error: 'The authenticator code is invalid or expired.' });
      return;
    }

    const [verified] = await db
      .update(users)
      .set({
        adminMfaLastCounter: counter,
        adminMfaFailedAttempts: 0,
        adminMfaLockedUntil: null,
      })
      .where(
        and(
          eq(users.id, record.id),
          isNotNull(users.adminMfaEnabledAt),
          or(isNull(users.adminMfaLastCounter), lt(users.adminMfaLastCounter, counter)),
        ),
      )
      .returning({ sessionVersion: users.adminMfaSessionVersion });

    if (!verified) {
      await recordFailedAttempt(record.id);
      res.status(401).json({ error: 'The authenticator code is invalid or expired.' });
      return;
    }

    issueMfaSession(req, res, verified.sessionVersion);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ verified: true });
  } catch {
    console.error('Admin MFA verification failed.');
    res.status(503).json({ error: 'Unable to verify the authenticator code.' });
  }
});

adminMfaRoutes.post(
  '/recovery/setup',
  ...adminIdentity,
  challengeLimiter,
  async (req: AuthRequest, res) => {
    const parsed = recoverySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid recovery code.' });
      return;
    }

    try {
      const record = await getMfaRecord(req.appUser!.id);
      if (!record?.enabledAt) {
        res.status(409).json({ error: 'Authenticator enrollment is required.' });
        return;
      }
      if (isLocked(record.lockedUntil)) {
        res.status(423).json({ error: 'Authenticator recovery is temporarily locked.' });
        return;
      }

      const recoveryHash = hashRecoveryCode(parsed.data.code);
      if (!recoveryHash) {
        await recordFailedAttempt(record.id);
        res.status(401).json({ error: 'The recovery code is invalid or has already been used.' });
        return;
      }

      const secret = createTotpSecret();
      const token = createEnrollmentToken();
      const now = new Date();
      const [reset] = await db
        .update(users)
        .set({
          adminMfaSecretEncrypted: null,
          adminMfaEnabledAt: null,
          adminMfaSetupSecretEncrypted: encryptTotpSecret(secret),
          adminMfaSetupTokenHash: hashEnrollmentToken(token),
          adminMfaSetupQrIssuedAt: null,
          adminMfaSetupExpiresAt: new Date(now.getTime() + ENROLLMENT_WINDOW_MS),
          adminMfaRecoveryCodeHashes: [],
          adminMfaLastCounter: null,
          adminMfaFailedAttempts: 0,
          adminMfaLockedUntil: null,
          adminMfaSessionVersion: sql`${users.adminMfaSessionVersion} + 1`,
        })
        .where(
          and(
            eq(users.id, record.id),
            isNotNull(users.adminMfaEnabledAt),
            sql`${recoveryHash} = ANY(${users.adminMfaRecoveryCodeHashes})`,
          ),
        )
        .returning({ id: users.id });

      if (!reset) {
        await recordFailedAttempt(record.id);
        res.status(401).json({ error: 'The recovery code is invalid or has already been used.' });
        return;
      }

      clearAdminMfaSessionCookie(res);
      setAdminMfaEnrollmentCookie(res, token);
      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json({
        setupRequired: true,
        expiresInSeconds: ENROLLMENT_WINDOW_MS / 1000,
      });
    } catch {
      console.error('Admin MFA recovery initiation failed.');
      res.status(503).json({ error: 'Unable to start secure authenticator recovery.' });
    }
  },
);
