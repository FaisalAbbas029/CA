import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/LocaleContext';
import { getInitials } from '../utils/propertyMath';
import { BrandLogo } from './BrandLogo';
import { LanguageSelector } from './LanguageSelector';

export function Navbar() {
  const { user, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const isHome = location.pathname === '/';
  const transparent = isHome && !scrolled && !mobileOpen;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen]);

  const listingTypeParam = new URLSearchParams(location.search).get('listingType');
  const isItemActive = (to: string): boolean => {
    if (to === '/') return location.pathname === '/';
    if (to === '/properties') {
      return location.pathname === '/properties' && listingTypeParam !== 'sale' && listingTypeParam !== 'rent';
    }
    if (to === '/properties?listingType=sale') {
      return location.pathname === '/properties' && listingTypeParam === 'sale';
    }
    if (to === '/properties?listingType=rent') {
      return location.pathname === '/properties' && listingTypeParam === 'rent';
    }
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const navItems = [
    { label: t('Home'), to: '/' },
    { label: t('About Us'), to: '/about' },
    { label: t('Properties'), to: '/properties' },
    { label: t('Buy'), to: '/properties?listingType=sale' },
    { label: t('Rent'), to: '/properties?listingType=rent' },
    { label: t('Services'), to: '/services' },
    { label: t('Agents'), to: '/agents' },
    { label: t('Contact Us'), to: '/contact' },
  ];

  const handleLogout = async () => {
    setAccountOpen(false);
    setMobileOpen(false);
    await signOut();
    navigate('/');
  };

  return (
    <header
      className={`z-40 w-full anim-fade-in transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 ${
        isHome ? 'fixed top-0 left-0 right-0' : 'sticky top-0'
      } ${
        transparent
          ? 'bg-gradient-to-b from-[#111111]/85 via-[#111111]/55 to-transparent border-b border-white/10'
          : 'bg-[#111111]/96 backdrop-blur-md border-b border-[#C9A227]/25 shadow-md'
      }`}
    >
      <div className="mx-auto flex h-[4.5rem] max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="group whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] rounded transition-transform duration-300 hover:scale-[1.02]"
          aria-label="CHAUDHAR AZHAR UNIPESSOAL LDA — Home"
        >
          <span className="hidden 2xl:inline-flex">
            <BrandLogo tone="dark" size="sm" showWordmark />
          </span>
          <span className="inline-flex 2xl:hidden">
            <BrandLogo tone="dark" size="sm" showWordmark={false} />
          </span>
        </Link>

        <nav
          aria-label={t('Primary navigation')}
          className="hidden lg:flex items-center gap-3.5 xl:gap-5 text-[12.5px] xl:text-[13px] font-medium text-white/90 min-w-0"
        >
          {navItems.map((item) => {
            const active = isItemActive(item.to);
            return (
              <Link
                key={item.label}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`nav-link-underline whitespace-nowrap shrink-0 py-1 ${
                  active ? 'text-[#E4C76B]' : 'text-white/90 hover:text-[#E4C76B]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <LanguageSelector />
          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((o) => !o)}
                aria-expanded={accountOpen}
                className="flex items-center gap-2 rounded-md border border-[#C9A227]/40 bg-[#252525]/90 px-3 py-1.5 text-xs font-semibold text-white hover:border-[#E4C76B] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-sm bg-[#C9A227] text-[11px] font-bold text-[#111111]">
                  {getInitials(user.fullName)}
                </span>
                <span className="max-w-[96px] truncate">{user.fullName.split(' ')[0]}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#E4C76B] transition-transform duration-200 ${
                    accountOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {accountOpen && (
                <div
                  className="anim-slide-down absolute right-0 mt-2 w-56 rounded-md border border-[#EAEAEA] bg-[#FFFFFF] py-1.5 shadow-xl z-50"
                  onMouseLeave={() => setAccountOpen(false)}
                >
                  <div className="border-b border-[#EAEAEA] px-4 py-2">
                    <p className="text-sm font-semibold text-[#111111] truncate">{user.fullName}</p>
                    <p className="text-xs text-[#777777] truncate">{user.email}</p>
                  </div>
                  <Link
                    to="/dashboard"
                    onClick={() => setAccountOpen(false)}
                    className="block px-4 py-2 text-sm text-[#111111] hover:bg-[#F8F8F6] hover:pl-5 transition-all"
                  >
                    {t('Customer Dashboard')}
                  </Link>
                  <Link
                    to="/agent"
                    onClick={() => setAccountOpen(false)}
                    className="block px-4 py-2 text-sm text-[#111111] hover:bg-[#F8F8F6] hover:pl-5 transition-all"
                  >
                    {t('Agent Portal')}
                  </Link>
                  {['super_admin', 'admin'].includes(user.role) && (
                    <Link
                      to="/admin"
                      onClick={() => setAccountOpen(false)}
                      className="block px-4 py-2 text-sm font-semibold text-[#8C6D11] hover:bg-[#F8F8F6] hover:pl-5 transition-all"
                    >
                      {t('Admin Panel')}
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="block w-full border-t border-[#EAEAEA] mt-1 px-4 py-2 text-left text-sm text-[#DC3545] hover:bg-[#F8F8F6] cursor-pointer"
                  >
                    {t('Sign Out')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link
                to="/login"
                className="nav-link-underline text-[13px] font-semibold text-white hover:text-[#E4C76B] whitespace-nowrap shrink-0 py-1"
              >
                {t('Login')}
              </Link>
              <Link
                to="/register"
                className="rounded-md border border-[#E4C76B]/60 px-3 py-1.5 text-[13px] font-semibold text-white hover:border-[#E4C76B] hover:text-[#E4C76B] hover:bg-white/5 whitespace-nowrap shrink-0"
              >
                {t('Sign Up')}
              </Link>
            </>
          )}
          <Link
            to={user ? '/agent?tab=add' : '/login?redirect=/agent?tab=add'}
            className="rounded-md bg-[#C9A227] px-3.5 py-2 text-[13px] font-bold text-[#111111] hover:bg-[#E4C76B] hover:shadow-md hover:shadow-[#C9A227]/20 whitespace-nowrap shrink-0"
          >
            {t('List Your Property')}
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label={mobileOpen ? t('Close navigation menu') : t('Open navigation menu')}
          aria-expanded={mobileOpen}
          className="flex lg:hidden h-10 w-10 items-center justify-center rounded-md border border-[#C9A227]/40 text-white hover:border-[#E4C76B] cursor-pointer"
        >
          <span className={`transition-transform duration-200 ${mobileOpen ? 'rotate-90' : 'rotate-0'}`}>
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </span>
        </button>
      </div>

      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          className="anim-fade-in fixed inset-x-0 top-[4.5rem] bottom-0 z-30 bg-[#111111]/60 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <div
        className={`relative z-40 grid lg:hidden transition-[grid-template-rows,opacity] duration-300 ease-out ${
          mobileOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        }`}
      >
        <div className="overflow-hidden border-t border-[#C9A227]/25 bg-[#111111] shadow-2xl">
          <div className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto px-4 py-4">
            <div className="mb-3 pb-3 border-b border-white/10">
              <span className="text-[11px] font-bold tracking-[0.06em] [word-spacing:0.14em] text-[#E4C76B]">
                CHAUDHAR AZHAR UNIPESSOAL LDA
              </span>
            </div>
            <nav className="flex flex-col gap-1"             aria-label={t('Mobile navigation')}>
              {navItems.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md px-3 py-2.5 text-sm font-medium text-white/90 hover:bg-[#252525] hover:text-[#E4C76B]"
                >
                  {item.label}
                </Link>
              ))}
              <div className="my-2 border-t border-white/10" />
              <LanguageSelector mobile />
              {user ? (
                <>
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-md px-3 py-2.5 text-sm font-medium text-white hover:bg-[#252525]"
                  >
                    {t('Customer Dashboard')}
                  </Link>
                  <Link
                    to="/agent"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-md px-3 py-2.5 text-sm font-medium text-white hover:bg-[#252525]"
                  >
                    {t('Agent Portal')}
                  </Link>
                  {['super_admin', 'admin'].includes(user.role) && (
                    <Link
                      to="/admin"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-md px-3 py-2.5 text-sm font-semibold text-[#E4C76B] hover:bg-[#252525]"
                    >
                      {t('Admin Panel')}
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-md px-3 py-2.5 text-left text-sm font-medium text-[#DC3545] hover:bg-[#252525] cursor-pointer"
                  >
                    {t('Sign Out')}
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2 px-1">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-md border border-white/25 px-3 py-2.5 text-center text-sm font-semibold text-white hover:border-[#E4C76B]"
                  >
                    {t('Login')}
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-md border border-[#C9A227]/60 px-3 py-2.5 text-center text-sm font-semibold text-[#E4C76B] hover:bg-[#252525]"
                  >
                    {t('Sign Up')}
                  </Link>
                </div>
              )}
              <Link
                to={user ? '/agent?tab=add' : '/login?redirect=/agent?tab=add'}
                onClick={() => setMobileOpen(false)}
                className="mt-2 rounded-md bg-[#C9A227] px-4 py-2.5 text-center text-sm font-bold text-[#111111] hover:bg-[#E4C76B]"
              >
                {t('List Your Property')}
              </Link>
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
}
