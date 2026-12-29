import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, authFetch, logOutFirebase, signInWithGoogle } from '../lib/firebase';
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
    siteName: 'CHAUDHAR AZHAR UNIPESSOAL LDA',
    logoUrl: '/assets/ca-logo-monogram.png',
    tagline: 'Residential and commercial real estate sales, rentals, and property management.',
    contactEmail: '',
    contactPhone: '',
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
      'CHAUDHAR AZHAR UNIPESSOAL LDA operates across real estate purchase and sale, leasing and rental, property management, and accommodation services. Registered office details are sourced from public corporate registry records; additional profile details remain configurable in the Admin Panel.',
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
      'Transparency notice: Sample property listings, demonstration advisor profiles, and sample testimonials shown in this marketplace are demonstration data and do not represent confirmed company inventory or personnel until replaced by an administrator.',
  },
  seo: {
    metaTitle: 'CHAUDHAR AZHAR UNIPESSOAL LDA — Real Estate Marketplace',
    metaDescription:
      'CHAUDHAR AZHAR UNIPESSOAL LDA — residential and commercial real estate sales, rentals, and property management platform.',
  },
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [settings, setSettings] = useState<PublicWebsiteSettings | null>(DEFAULT_SETTINGS);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/settings/public');
      if (!res.ok) return;
      const data = await res.json();
      if (data?.settings) {
        const merged: PublicWebsiteSettings = {
          brand: { ...DEFAULT_SETTINGS.brand, ...(data.settings.brand || {}) },
          hero: { ...DEFAULT_SETTINGS.hero, ...(data.settings.hero || {}) },
          about: { ...DEFAULT_SETTINGS.about, ...(data.settings.about || {}) },
          seo: { ...DEFAULT_SETTINGS.seo, ...(data.settings.seo || {}) },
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

  const syncProfile = useCallback(async (fbUser: FirebaseUser | null) => {
    if (!fbUser) {
      setUser(null);
      return;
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
      } else {
        const err = await res.json().catch(() => ({}));
        setAuthError(err.error || 'Unable to verify account profile.');
        setUser(null);
      }
    } catch {
      setAuthError('Network error while checking your account.');
      setUser(null);
    }
  }, []);

  useEffect(() => {
    void refreshSettings();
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
      await syncProfile(cred.user);
      notify('Signed in successfully.', 'success');
      return true;
    } catch (error) {
      const message =
        error instanceof Error && error.message.includes('popup-closed')
          ? 'Sign-in window was closed before completing.'
          : 'Unable to complete sign-in. Please allow popups and try again.';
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
