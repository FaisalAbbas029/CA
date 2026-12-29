import { eq } from 'drizzle-orm';
import type { NextFunction, Response } from 'express';
import type { AuthRequest } from './auth.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { verifyAdminMfaSession } from '../services/adminMfaCrypto.ts';

const isProduction = process.env['NODE_ENV'] === 'production';
export const ADMIN_MFA_SESSION_COOKIE = isProduction ? '__Host-admin-mfa' : 'admin_mfa_session';
export const ADMIN_MFA_ENROLLMENT_COOKIE = isProduction
  ? '__Host-admin-enrollment'
  : 'admin_mfa_enrollment';

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'strict' as const,
  path: '/',
};

export function setAdminMfaSessionCookie(res: Response, token: string): void {
  res.cookie(ADMIN_MFA_SESSION_COOKIE, token, {
    ...COOKIE_OPTIONS,
    maxAge: 8 * 60 * 60 * 1000,
  });
}

export function setAdminMfaEnrollmentCookie(res: Response, token: string): void {
  res.cookie(ADMIN_MFA_ENROLLMENT_COOKIE, token, {
    ...COOKIE_OPTIONS,
    maxAge: 10 * 60 * 1000,
  });
}

export function clearAdminMfaSessionCookie(res: Response): void {
  res.clearCookie(ADMIN_MFA_SESSION_COOKIE, COOKIE_OPTIONS);
}

export function clearAdminMfaEnrollmentCookie(res: Response): void {
  res.clearCookie(ADMIN_MFA_ENROLLMENT_COOKIE, COOKIE_OPTIONS);
}

export function readRequestCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0 || part.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

export const requireAdminMfa = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.appUser || !['super_admin', 'admin'].includes(req.appUser.role)) {
    next();
    return;
  }

  try {
    const [mfa] = await db
      .select({
        enabledAt: users.adminMfaEnabledAt,
        sessionVersion: users.adminMfaSessionVersion,
      })
      .from(users)
      .where(eq(users.id, req.appUser.id))
      .limit(1);

    if (!mfa?.enabledAt) {
      res.status(403).json({
        error: 'Administrator authenticator setup is required.',
        code: 'ADMIN_MFA_SETUP_REQUIRED',
      });
      return;
    }

    const sessionToken = readRequestCookie(req.headers.cookie, ADMIN_MFA_SESSION_COOKIE);
    const authTime = req.firebaseUser?.auth_time;
    if (
      !sessionToken ||
      typeof authTime !== 'number' ||
      !verifyAdminMfaSession(
        sessionToken,
        req.appUser.uid,
        mfa.sessionVersion,
        authTime,
      )
    ) {
      res.status(403).json({
        error: 'Administrator authenticator verification is required.',
        code: 'ADMIN_MFA_REQUIRED',
      });
      return;
    }

    next();
  } catch {
    console.error('Admin MFA authorization lookup failed.');
    res.status(503).json({ error: 'Unable to verify administrator security status.' });
  }
};
