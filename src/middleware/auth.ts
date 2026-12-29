import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export type AppRole = 'super_admin' | 'admin' | 'agent' | 'customer';

export interface DbUserSummary {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  role: AppRole;
  status: string;
  bio: string | null;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  appUser?: DbUserSummary;
}

export async function syncFirebaseUser(decoded: DecodedIdToken): Promise<DbUserSummary> {
  const email = (decoded.email ?? '').trim().toLowerCase();
  if (!email) {
    throw new Error('Verified account must include an email address.');
  }
  const fallbackName = email.split('@')[0] || 'Member';
  const fullName = decoded.name?.trim() || fallbackName;
  const avatarUrl = decoded.picture?.trim() || '';
  const initialAdminEmail = (process.env['INITIAL_ADMIN_EMAIL'] || '').trim().toLowerCase();
  const isInitialAdmin =
    Boolean(initialAdminEmail) &&
    email === initialAdminEmail &&
    decoded.email_verified === true;

  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, decoded.uid))
      .limit(1);

    if (existing.length > 0) {
      const current = existing[0];
      const shouldBootstrap = isInitialAdmin && !current.initialAdminBootstrapCompleted;
      const nextRole: AppRole = shouldBootstrap ? 'super_admin' : (current.role as AppRole);

      const updated = await db
        .update(users)
        .set({
          email,
          avatarUrl: current.avatarUrl || avatarUrl,
          role: nextRole,
          initialAdminBootstrapCompleted:
            current.initialAdminBootstrapCompleted || isInitialAdmin,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(users.id, current.id))
        .returning();

      const row = updated[0];
      return {
        id: row.id,
        uid: row.uid,
        email: row.email,
        fullName: row.fullName,
        phone: row.phone,
        avatarUrl: row.avatarUrl,
        role: row.role as AppRole,
        status: row.status,
        bio: row.bio,
      };
    }

    const byEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (byEmail.length > 0) {
      const current = byEmail[0];
      const shouldBootstrap = isInitialAdmin && !current.initialAdminBootstrapCompleted;
      const updated = await db
        .update(users)
        .set({
          uid: decoded.uid,
          avatarUrl: current.avatarUrl || avatarUrl,
          role: shouldBootstrap ? 'super_admin' : current.role,
          initialAdminBootstrapCompleted:
            current.initialAdminBootstrapCompleted || isInitialAdmin,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(users.id, current.id))
        .returning();

      const row = updated[0];
      return {
        id: row.id,
        uid: row.uid,
        email: row.email,
        fullName: row.fullName,
        phone: row.phone,
        avatarUrl: row.avatarUrl,
        role: row.role as AppRole,
        status: row.status,
        bio: row.bio,
      };
    }

    const inserted = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email,
        fullName,
        avatarUrl,
        role: isInitialAdmin ? 'super_admin' : 'customer',
        initialAdminBootstrapCompleted: isInitialAdmin,
        status: 'active',
        lastLoginAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
        },
      })
      .returning();

    const row = inserted[0];
    return {
      id: row.id,
      uid: row.uid,
      email: row.email,
      fullName: row.fullName,
      phone: row.phone,
      avatarUrl: row.avatarUrl,
      role: row.role as AppRole,
      status: row.status,
      bio: row.bio,
    };
  } catch (error) {
    console.error('Failed to sync authenticated user:', error);
    throw new Error('Unable to verify account record. Please try again later.', {
      cause: error,
    });
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const appUser = await syncFirebaseUser(decoded);
    if (appUser.status === 'suspended' || appUser.status === 'inactive') {
      res.status(403).json({ error: 'Your account is currently disabled.' });
      return;
    }
    req.firebaseUser = decoded;
    req.appUser = appUser;
    next();
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        const decoded = await adminAuth.verifyIdToken(token);
        const appUser = await syncFirebaseUser(decoded);
        if (appUser.status === 'active') {
          req.firebaseUser = decoded;
          req.appUser = appUser;
        }
      } catch {
        // Public route proceeds anonymously
      }
    }
  }
  next();
};

export const requireRoles = (...allowedRoles: AppRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.appUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.appUser.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
};
