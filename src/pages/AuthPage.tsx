import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  KeyRound,
  Loader2,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { LocalizedContent, useTranslation } from '../context/LocaleContext';
import { LanguageSelector } from '../components/LanguageSelector';

export function AuthPage() {
  const { user, settings, signIn, authError, loading } = useAuth();
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const rawRedirect = searchParams.get('redirect') || '/dashboard';
  const safeRedirect =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/dashboard';
  const isRegister = location.pathname === '/register';
  const isAdminRedirect = safeRedirect.startsWith('/admin');
  const siteName = settings?.brand.siteName || 'CHAUDHARY AZHAR UNIPESSOAL LDA';
  const officeAddress =
    settings?.brand.officeAddress || 'Avenida da Liberdade, Nº 144, 2º Dto, 1250-146 Lisboa, Portugal';

  useEffect(() => {
    if (!loading && user) {
      navigate(safeRedirect, { replace: true });
    }
  }, [loading, user, navigate, safeRedirect]);

  const handleGoogleSignIn = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const ok = await signIn();
      if (ok) {
        navigate(safeRedirect, { replace: true });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LocalizedContent>
    <div className="grid min-h-[100dvh] grid-cols-1 bg-[#F8F8F6] lg:grid-cols-12">
      {/* Left: Full-bleed Architectural Showcase (Desktop lg+) */}
      <aside className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between overflow-hidden bg-[#111111] p-10 xl:p-14 text-white">
        <picture className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          <source type="image/webp" srcSet="/assets/hero/slide-2-villa.webp" />
          <img
            src="/assets/hero/slide-2-villa.jpg"
            alt="Luxury architectural coastal villa at golden hour"
            loading="eager"
            className="hero-kb-zoom-in h-full w-full object-cover object-center"
          />
        </picture>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#111111]/92 via-[#111111]/55 to-[#111111]/65"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#111111]/60 via-transparent to-[#111111]/35"
        />

        {/* Top Brand Row */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E4C76B] rounded"
            aria-label={`${siteName} — Home`}
          >
            <BrandLogo tone="dark" size="sm" showWordmark />
          </Link>
        </div>

        {/* Center Editorial Messaging */}
        <div className="relative z-10 max-w-xl my-auto py-12">
          <p className="anim-fade-up inline-flex items-center gap-2 border-l-2 border-[#C9A227] pl-3 text-xs font-bold uppercase tracking-[0.18em] text-[#E4C76B]">
            {isAdminRedirect ? t('Executive Management Console') : t('Client & Advisor Portal')}
          </p>
          <h1
            style={{ animationDelay: '90ms' }}
            className="anim-fade-up mt-4 text-[clamp(2rem,3.4vw,3.1rem)] font-extrabold leading-[1.1] tracking-tight text-white"
          >
            {isAdminRedirect
              ? t('Structured oversight for your real estate portfolio.')
              : t('Private access to curated properties and inquiries.')}
          </h1>
          <p
            style={{ animationDelay: '170ms' }}
            className="anim-fade-up mt-4 text-sm xl:text-base leading-relaxed text-white/80 max-w-lg"
          >
            {isAdminRedirect
              ? t('Review pending listings, manage advisors and role permissions, update company profile settings, and track inquiries in one unified console.')
              : t('Save favorite homes, compare specifications side by side, follow inquiry updates, and submit listings through a secure workspace.')}
          </p>

          <div
            style={{ animationDelay: '250ms' }}
            className="anim-fade-up mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-6 text-xs"
          >
            <div>
              <ShieldCheck className="h-4 w-4 text-[#C9A227]" />
              <p className="mt-2 font-bold text-white">{t('Verified Access')}</p>
              <p className="mt-0.5 text-white/65">{t('Role-gated portals')}</p>
            </div>
            <div>
              <Building2 className="h-4 w-4 text-[#C9A227]" />
              <p className="mt-2 font-bold text-white">{t('Live Inventory')}</p>
              <p className="mt-0.5 text-white/65">{t('Real-time PostgreSQL sync')}</p>
            </div>
            <div>
              <KeyRound className="h-4 w-4 text-[#C9A227]" />
              <p className="mt-2 font-bold text-white">{t('Unified Platform')}</p>
              <p className="mt-0.5 text-white/65">{t('Sales, rentals & CMS')}</p>
            </div>
          </div>
        </div>

        {/* Bottom Registered Office */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/12 pt-5 text-xs text-white/75">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C9A227]" />
            <span>{officeAddress}</span>
          </span>
          <span className="text-white/55">© {new Date().getFullYear()} {siteName}</span>
        </div>
      </aside>

      {/* Right: Premium Authentication Card Column */}
      <main className="relative flex lg:col-span-6 xl:col-span-5 flex-col justify-between px-4 py-6 sm:px-8 sm:py-10 lg:px-10 xl:px-14">
        {/* Mobile/Tablet Top Bar */}
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#777777] hover:text-[#111111] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('Back to Marketplace')}
          </Link>
          <LanguageSelector />
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C6D11]">
            {isAdminRedirect ? t('Admin Access') : isRegister ? t('Register') : t('Sign In')}
          </span>
        </div>

        {/* Centered Form Card */}
        <div className="mx-auto my-8 w-full max-w-[440px]">
          <div className="anim-fade-up rounded-2xl border border-[#EAEAEA] bg-[#FFFFFF] p-6 sm:p-8 lg:p-9 shadow-[0_20px_60px_-24px_rgba(17,17,17,0.14)]">
            <div className="mb-6 flex flex-col items-start gap-2.5 border-b border-[#EAEAEA] pb-5">
              <BrandLogo tone="light" size="md" showWordmark={false} />
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#111111] break-words">
                  {siteName}
                </p>
                {isAdminRedirect && (
                  <span className="mt-1.5 inline-flex items-center gap-1.5 rounded border border-[#C9A227]/35 bg-[#C9A227]/10 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#8C6D11]">
                    <ShieldCheck className="h-3 w-3" /> {t('Administrator Portal')}
                  </span>
                )}
              </div>
            </div>

            {/* Mode Switcher Tabs (Sign In / Register) */}
            {!isAdminRedirect && (
              <div className="mb-6 flex rounded-lg border border-[#EAEAEA] bg-[#F8F8F6] p-1">
                <Link
                  to={`/login${rawRedirect !== '/dashboard' ? `?redirect=${encodeURIComponent(safeRedirect)}` : ''}`}
                  className={`flex-1 rounded-md py-2 text-center text-xs font-bold transition-all ${
                    !isRegister
                      ? 'bg-[#111111] text-[#E4C76B] shadow-xs'
                      : 'text-[#777777] hover:text-[#111111]'
                  }`}
                >
                  {t('Sign In')}
                </Link>
                <Link
                  to={`/register${rawRedirect !== '/dashboard' ? `?redirect=${encodeURIComponent(safeRedirect)}` : ''}`}
                  className={`flex-1 rounded-md py-2 text-center text-xs font-bold transition-all ${
                    isRegister
                      ? 'bg-[#111111] text-[#E4C76B] shadow-xs'
                      : 'text-[#777777] hover:text-[#111111]'
                  }`}
                >
                  {t('Create Account')}
                </Link>
              </div>
            )}

            <h2 className="text-2xl font-extrabold tracking-tight text-[#111111]">
              {isAdminRedirect
                ? t('Sign in to Admin Console')
                : isRegister
                  ? t('Create your account')
                  : t('Welcome back')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#777777]">
              {isAdminRedirect
                ? `${t('Sign in with an authorized administrator Google account to access inventory controls, analytics, user roles, and company settings for')} ${siteName}.`
                : t('Continue securely with your Google account to access saved favorites, comparisons, inquiry tracking, and property submissions.')}
            </p>

            {authError && (
              <div
                role="alert"
                className="anim-fade-in mt-5 rounded-lg border border-[#DC3545]/35 bg-[#DC3545]/6 px-4 py-3 text-xs font-medium leading-relaxed text-[#DC3545]"
              >
                {t(authError)}
              </div>
            )}

            {loading ? (
              <div className="mt-6 flex items-center justify-center gap-2.5 rounded-lg border border-[#EAEAEA] bg-[#F8F8F6] px-4 py-3.5 text-sm font-semibold text-[#777777]">
                <Loader2 className="h-4 w-4 animate-spin text-[#C9A227]" />
                {t('Checking your session…')}
              </div>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleSignIn}
                className="group mt-6 flex w-full items-center justify-center gap-3 rounded-lg bg-[#111111] px-4 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-[#252525] hover:shadow-md disabled:opacity-65 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#E4C76B]" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-[#E4C76B] transition-transform duration-300 group-hover:scale-110" />
                )}
                <span>{submitting ? t('Authenticating…') : t('Continue with Google Account')}</span>
                {!submitting && (
                  <ArrowRight className="h-4 w-4 text-[#C9A227] transition-transform duration-300 group-hover:translate-x-0.5" />
                )}
              </button>
            )}

            <div className="mt-6 space-y-3 border-t border-[#EAEAEA] pt-5 text-xs leading-relaxed text-[#777777]">
              <p>
                {isAdminRedirect
                  ? `${t('Sign in with an authorized administrator Google account to access inventory controls, analytics, user roles, and company settings for')} ${siteName}.`
                  : t('Authentication is verified through encrypted Google Sign-In and synchronized with our platform database. New members receive standard customer access; authorized administrators manage Agent and Admin roles.')}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Link
                  to="/properties"
                  className="font-semibold text-[#8C6D11] hover:text-[#111111] transition-colors"
                >
                  {t('Explore public listings')}
                </Link>
                <Link
                  to="/contact"
                  className="font-semibold text-[#777777] hover:text-[#111111] transition-colors"
                >
                  {t('Need help?')}
                </Link>
              </div>
            </div>
          </div>

          {/* Mobile compact office caption */}
          <p className="mt-5 text-center text-[11px] leading-relaxed text-[#777777] lg:hidden">
            {officeAddress}
          </p>
        </div>

        {/* Bottom Copyright (Desktop right pane subtle footer) */}
        <p className="text-center text-[11px] text-[#777777] lg:text-left">
          {t('Protected by role-based access controls')} · {siteName}
        </p>
      </main>
    </div>
    </LocalizedContent>
  );
}
