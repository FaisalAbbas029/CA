import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getRedirectResult, onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, authFetch, logOutFirebase, signInWithGoogle } from '../lib/firebase';
import { useTranslation } from './LocaleContext';
import type { PublicWebsiteSettings, UserProfile } from '../types';

export interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  user: UserProfile | null;
  loading: boolean;
  authError: string | null;
  settings: PublicWebsiteSettings | null;
  signIn: () => Promise<boolean>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;
  toggleFavorite: (propertyId: number, currentlyFavorited: boolean) => Promise<boolean | null>;
  toggleCompare: (propertyId: number, currentlyCompared: boolean) => Promise<boolean | null>;
}

const DEFAULT_SETTINGS: PublicWebsiteSettings = {
  brand: {
    siteName: 'CHAUDHARY AZHAR UNIPESSOAL LDA',
    logoUrl: '/assets/ca-logo-monogram.png',
    tagline: 'Residential and commercial real estate sales, rentals, and property management.',
    contactEmail: 'chaudharyazharlda@gmail.com',
    contactPhone: '+351 920 609 986',
    officeAddress: 'Avenida da Liberdade, Nº 144, 2º Dto, 1250-146 Lisboa, Portugal',
    city: 'Lisboa',
    country: 'Portugal',
    websiteUrl: '',
    googleBusinessProfileUrl: 'https://share.google/ftv3kXMbvEyY0wmxD',
    businessHours: '',
    latitude: 38.71937,
    longitude: -9.14415,
    socialLinks: {},
  },
  hero: {
    headline: 'Refined real estate representation in Lisbon and beyond.',
    subheadline:
      'Explore residential homes, apartments, villas, rentals, and commercial spaces through a structured property marketplace.',
    heroImageUrl: '/src/assets/images/hero_modern_residence_1798449069875.jpg',
  },
  about: {
    intro:
      'CHAUDHARY AZHAR UNIPESSOAL LDA operates across real estate purchase and sale, leasing and rental, property management, and accommodation services. Registered office details are sourced from public corporate registry records; additional profile details remain configurable in the Admin Panel.',
    mission:
      'Deliver clear, dependable real estate representation grounded in verified property documentation and responsive client communication.',
    vision:
      'Build a trusted, modern property marketplace where buyers, tenants, owners, and advisors can transact with confidence.',
    commitment:
      'We prioritize accuracy over assumption. Company details, contact channels, and property records are published only when verified or confirmed by administrators.',
    servicesNote:
      'Real estate acquisition, sales, rentals, and property management services.',
    values: [
      {
        title: 'Transparency',
        description: 'Property records and company details are kept clear, accurate, and administrator-verified.',
      },
      {
        title: 'Accountability',
        description: 'Customer inquiries and viewing requests are tracked from initial message through advisor follow-up.',
      },
      {
        title: 'Discretion',
        description: 'Client information and listing documentation are handled with professional care.',
      },
      {
        title: 'Service Focus',
        description: 'Dedicated workflows support residential buyers, tenants, property owners, and commercial clients.',
      },
    ],
    notice:
      'Transparency notice: Demonstration property listings and testimonials are fictional and do not represent verified company inventory. Team profiles use client-provided information.',
  },
  seo: {
    metaTitle: 'CHAUDHARY AZHAR UNIPESSOAL LDA — Real Estate Marketplace',
    metaDescription:
      'CHAUDHARY AZHAR UNIPESSOAL LDA — residential and commercial real estate sales, rentals, and property management platform.',
  },
};

function correctCompanySpelling(value: unknown, fallback: string): string {
  const text = typeof value === 'string' && value ? value : fallback;
  return text.replace(/CHAUDHAR(?= AZHAR)/g, 'CHAUDHARY');
}

const AuthContext = createContext<AuthContextValue | null>(null);

const GOOGLE_SIGN_IN_ERRORS: Record<string, string> = {
  'auth/unauthorized-domain':
    'Google sign-in is blocked for this domain. Add this site in Firebase Authentication > Settings > Authorized domains.',
  'auth/popup-blocked':
    'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.',
  'auth/popup-closed-by-user': 'Sign-in was canceled before it finished.',
  'auth/cancelled-popup-request':
    'Another Google sign-in popup is already open. Close it and try again.',
  'auth/operation-not-allowed':
    'Google sign-in is disabled for this Firebase project. Enable Google in Firebase Authentication sign-in providers.',
  'auth/network-request-failed':
    'Google sign-in could not reach Firebase. Check your internet connection and try again.',
};

function getFirebaseErrorCode(error: unknown): string {
  return error &&
    typeof error === 'object' &&
    'code' in error &&
    typeof error.code === 'string'
    ? error.code
    : 'unknown';
}

function getGoogleSignInErrorMessage(error: unknown): string {
  const errorCode = getFirebaseErrorCode(error);
  return (
    GOOGLE_SIGN_IN_ERRORS[errorCode] ||
    (error instanceof Error && error.message.includes('popup-closed')
      ? 'Sign-in was canceled before it finished.'
      : 'Unable to complete sign-in. Please try again.')
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [settings, setSettings] = useState<PublicWebsiteSettings | null>(DEFAULT_SETTINGS);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, message: t(message), tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, [t]);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/settings/public');
      if (!res.ok) return;
      const data = await res.json();
      if (data?.settings) {
        const merged: PublicWebsiteSettings = {
          brand: {
            ...DEFAULT_SETTINGS.brand,
            ...(data.settings.brand || {}),
            siteName: correctCompanySpelling(
              data.settings.brand?.siteName,
              DEFAULT_SETTINGS.brand.siteName,
            ),
          },
          hero: { ...DEFAULT_SETTINGS.hero, ...(data.settings.hero || {}) },
          about: {
            ...DEFAULT_SETTINGS.about,
            ...(data.settings.about || {}),
            intro: correctCompanySpelling(
              data.settings.about?.intro,
              DEFAULT_SETTINGS.about.intro,
            ),
          },
          seo: {
            ...DEFAULT_SETTINGS.seo,
            ...(data.settings.seo || {}),
            metaTitle: correctCompanySpelling(
              data.settings.seo?.metaTitle,
              DEFAULT_SETTINGS.seo.metaTitle,
            ),
            metaDescription: correctCompanySpelling(
              data.settings.seo?.metaDescription,
              DEFAULT_SETTINGS.seo.metaDescription,
            ),
          },
        };
        setSettings(merged);
        if (merged.seo.metaTitle) {
          document.title = merged.seo.metaTitle;
        }
        const descMeta = document.querySelector('meta[name="description"]');
        if (descMeta && merged.seo.metaDescription) {
          descMeta.setAttribute('content', merged.seo.metaDescription);
        }
      }
    } catch {
      // Keep default fallback settings silently
    }
  }, []);

  const syncProfile = useCallback(async (fbUser: FirebaseUser | null): Promise<boolean> => {
    if (!fbUser) {
      setUser(null);
      return false;
    }
    try {
      const token = await fbUser.getIdToken();
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        setAuthError(null);
        return true;
      } else {
        const err = await res.json().catch(() => ({}));
        setAuthError(err.error || 'Unable to verify account profile.');
        setUser(null);
        return false;
      }
    } catch {
      setAuthError('Network error while checking your account.');
      setUser(null);
      return false;
    }
  }, []);

  useEffect(() => {
    void refreshSettings();
    void getRedirectResult(auth).catch((error: unknown) => {
      const errorCode = getFirebaseErrorCode(error);
      console.error(`Google redirect sign-in failed (${errorCode}).`);
      setAuthError(getGoogleSignInErrorMessage(error));
    });
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      await syncProfile(fbUser);
      setLoading(false);
    });
    return () => unsub();
  }, [refreshSettings, syncProfile]);

  const signIn = useCallback(async (): Promise<boolean> => {
    try {
      setAuthError(null);
      const cred = await signInWithGoogle();
      if (!cred) {
        setAuthError('Your browser blocked the Google sign-in popup. Continuing in this tab.');
        return false;
      }
      if (!(await syncProfile(cred.user))) return false;
      notify('Signed in successfully.', 'success');
      return true;
    } catch (error) {
      const errorCode = getFirebaseErrorCode(error);
      const message = getGoogleSignInErrorMessage(error);
      console.error(`Google sign-in failed (${errorCode}).`);
      setAuthError(message);
      notify(message, 'error');
      return false;
    }
  }, [notify, syncProfile]);

  const signOut = useCallback(async () => {
    let adminSessionClearFailed = false;
    if (user && ['super_admin', 'admin'].includes(user.role)) {
      try {
        const response = await authFetch('/api/admin/mfa/session/logout', { method: 'POST' });
        adminSessionClearFailed = !response.ok;
      } catch {
        adminSessionClearFailed = true;
      }
    }
    await logOutFirebase();
    setUser(null);
    notify(
      adminSessionClearFailed
        ? 'You have been signed out. The administrator session cookie could not be cleared and will expire automatically.'
        : 'You have been signed out.',
      adminSessionClearFailed ? 'error' : 'info',
    );
  }, [notify, user]);

  const refreshUser = useCallback(async () => {
    await syncProfile(auth.currentUser);
  }, [syncProfile]);

  const toggleFavorite = useCallback(
    async (propertyId: number, currentlyFavorited: boolean): Promise<boolean | null> => {
      if (!auth.currentUser) {
        notify('Please sign in to save favorite properties.', 'info');
        return null;
      }
      try {
        const res = await authFetch(`/api/favorites/${propertyId}`, {
          method: currentlyFavorited ? 'DELETE' : 'POST',
        });
        if (!res.ok) {
          notify('Unable to update favorite status.', 'error');
          return null;
        }
        const next = !currentlyFavorited;
        notify(next ? 'Saved to your favorites.' : 'Removed from favorites.', 'success');
        return next;
      } catch {
        notify('Please sign in to save favorites.', 'error');
        return null;
      }
    },
    [notify],
  );

  const toggleCompare = useCallback(
    async (propertyId: number, currentlyCompared: boolean): Promise<boolean | null> => {
      if (!auth.currentUser) {
        notify('Please sign in to compare properties.', 'info');
        return null;
      }
      try {
        const res = await authFetch(`/api/compare/${propertyId}`, {
          method: currentlyCompared ? 'DELETE' : 'POST',
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          notify(data.error || 'Unable to update comparison list.', 'error');
          return null;
        }
        const next = !currentlyCompared;
        notify(next ? 'Added to property comparison.' : 'Removed from comparison.', 'success');
        return next;
      } catch {
        notify('Unable to update comparison list.', 'error');
        return null;
      }
    },
    [notify],
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        user,
        loading,
        authError,
        settings,
        signIn,
        signOut,
        refreshUser,
        refreshSettings,
        notify,
        toggleFavorite,
        toggleCompare,
      }}
    >
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)]"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`anim-toast-in rounded-md border px-4 py-3 text-sm font-medium shadow-lg ${
                t.tone === 'success'
                  ? 'bg-[#FFFFFF] border-[#219653]/35 text-[#111111]'
                  : t.tone === 'error'
                    ? 'bg-[#FFFFFF] border-[#DC3545]/40 text-[#DC3545]'
                    : 'bg-[#111111] border-[#C9A227]/40 text-white'
              }`}
            >
              {t.message}
            </div>
          ))}
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
