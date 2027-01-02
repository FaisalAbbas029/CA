import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  ExternalLink,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import type { UserProfile } from '../../types';
import { getInitials, statusLabel } from '../../utils/propertyMath';
import { LanguageSelector } from '../LanguageSelector';
import { useTranslation } from '../../context/LocaleContext';

export interface AdminNavItem<T extends string> {
  key: T;
  label: string;
  badge?: number;
  icon: LucideIcon;
  section?: string;
}

interface AdminShellProps<T extends string> {
  user: UserProfile;
  siteName: string;
  navItems: Array<AdminNavItem<T>>;
  activeTab: T;
  pageTitle: string;
  pageSubtitle?: string;
  pendingCount: number;
  globalSearch: string;
  onGlobalSearchChange: (value: string) => void;
  onTabChange: (tab: T) => void;
  onRequestSignOut: () => void;
  children: ReactNode;
}

export function AdminShell<T extends string>({
  user,
  siteName,
  navItems,
  activeTab,
  pageTitle,
  pageSubtitle,
  pendingCount,
  globalSearch,
  onGlobalSearchChange,
  onTabChange,
  onRequestSignOut,
  children,
}: AdminShellProps<T>) {
  const { t } = useTranslation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  // Close mobile drawer with Escape and lock background scrolling
  useEffect(() => {
    if (!mobileNavOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileNavOpen]);

  // Close profile menu on Escape
  useEffect(() => {
    if (!profileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [profileOpen]);

  // Group nav items cleanly while preserving order
  const sections: Array<{ name: string; items: Array<AdminNavItem<T>> }> = [];
  for (const item of navItems) {
    const groupName = item.section || 'Management';
    const existing = sections.find((s) => s.name === groupName);
    if (existing) {
      existing.items.push(item);
    } else {
      sections.push({ name: groupName, items: [item] });
    }
  }

  const renderNavContent = (collapsed: boolean, closeOnSelect: boolean) => (
    <div className="flex flex-1 flex-col justify-between gap-6 py-4">
      <nav className="space-y-5 px-2.5"       aria-label={t('Admin navigation')}>
        {sections.map((section) => (
          <div key={section.name}>
            {!collapsed && (
              <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/40">
                  {t(section.name)}
              </p>
            )}
            <div className="space-y-1">
              {section.items.map((item) => {
                const active = activeTab === item.key;
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    title={collapsed ? item.label : undefined}
                    onClick={() => {
                      onTabChange(item.key);
                      if (closeOnSelect) setMobileNavOpen(false);
                    }}
                    className={`group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-[12.5px] font-medium transition-all cursor-pointer ${
                      collapsed ? 'justify-center px-2' : ''
                    } ${
                      active
                        ? 'bg-[#C9A227] text-[#111111] font-bold shadow-sm'
                        : 'text-white/75 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                        active ? 'text-[#111111]' : 'text-[#E4C76B]/80'
                      }`}
                    />
                    {!collapsed && (
                      <>
                        <span className="flex-1 truncate text-left">{item.label}</span>
                        {typeof item.badge === 'number' && item.badge > 0 && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                              active
                                ? 'bg-[#111111]/15 text-[#111111]'
                                : 'bg-[#C9A227]/20 text-[#E4C76B]'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Sidebar Utility Actions */}
      <div className="border-t border-white/10 px-2.5 pt-3 space-y-1">
        <Link
          to="/"
          title={collapsed ? 'View Live Site' : undefined}
          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-white/75 hover:bg-white/8 hover:text-[#E4C76B] ${
            collapsed ? 'justify-center px-2' : ''
          }`}
        >
          <ExternalLink className="h-4 w-4 shrink-0 text-[#E4C76B]/80" />
          {!collapsed && <span>{t('View Live Site')}</span>}
        </Link>
        <button
          type="button"
          title={collapsed ? 'Sign Out' : undefined}
          onClick={() => {
            if (closeOnSelect) setMobileNavOpen(false);
            onRequestSignOut();
          }}
          className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-white/75 hover:bg-[#DC3545]/15 hover:text-[#ff8f99] cursor-pointer ${
            collapsed ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>{t('Sign Out')}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[100dvh] w-full bg-[#F8F8F6] text-[#111111]">
      {/* Desktop Sticky / Collapsible Sidebar (lg+) */}
      <aside
        className={`hidden lg:flex shrink-0 flex-col sticky top-0 h-[100dvh] bg-[#111111] border-r border-[#C9A227]/20 text-white transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          sidebarCollapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {/* Sidebar Brand Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-white/10 px-4 ${
            sidebarCollapsed ? 'justify-center' : 'justify-between gap-2'
          }`}
        >
          <Link to="/" className="min-w-0 flex items-center gap-2.5" aria-label={siteName}>
            <BrandLogo tone="dark" size="sm" showWordmark={false} />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-[11px] font-extrabold tracking-[0.06em] text-[#E4C76B]">
                  {t('Admin Console')}
                </p>
                <p className="truncate text-[10px] text-white/50">CHAUDHARY AZHAR</p>
              </div>
            )}
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto">{renderNavContent(sidebarCollapsed, false)}</div>
      </aside>

      {/* Mobile / Small Tablet Slide-in Drawer (< lg) */}
      {mobileNavOpen &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex lg:hidden" role="dialog" aria-modal="true" aria-label={t('Admin navigation menu')}>
            <div
              aria-hidden="true"
              onClick={() => setMobileNavOpen(false)}
              className="anim-fade-in fixed inset-0 bg-[#111111]/65 backdrop-blur-[2px]"
            />
            <aside className="anim-slide-right relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-[#111111] text-white shadow-2xl border-r border-[#C9A227]/25">
              <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BrandLogo tone="dark" size="sm" showWordmark={false} />
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-extrabold tracking-[0.06em] text-[#E4C76B]">
                      {t('Admin Console')}
                    </p>
                    <p className="truncate text-[10px] text-white/50">CHAUDHARY AZHAR</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label={t('Close admin menu')}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">{renderNavContent(false, true)}</div>
            </aside>
          </div>,
          document.body,
        )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Admin Top Bar */}
        <header className="sticky top-0 z-30 border-b border-[#EAEAEA] bg-[#FFFFFF]/95 backdrop-blur-md">
          <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              {/* Mobile Hamburger */}
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label={t('Open admin menu')}
                className="flex lg:hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#EAEAEA] bg-white text-[#111111] hover:border-[#C9A227] cursor-pointer"
              >
                <Menu className="h-4.5 w-4.5" />
              </button>

              {/* Desktop Sidebar Collapse Toggle */}
              <button
                type="button"
                onClick={() => setSidebarCollapsed((c) => !c)}
                aria-label={sidebarCollapsed ? t('Expand sidebar') : t('Collapse sidebar')}
                className="hidden lg:flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#EAEAEA] bg-white text-[#111111] hover:border-[#C9A227] hover:text-[#8C6D11] cursor-pointer"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>

              {/* Breadcrumbs + Page Title */}
              <div className="min-w-0">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#8C6D11] truncate">
                  {t('Admin Console')} <span className="text-[#EAEAEA] mx-1">/</span>{' '}
                  <span className="text-[#777777]">{pageTitle}</span>
                </p>
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#111111] truncate">
                  {pageTitle}
                </h1>
              </div>
            </div>

            {/* Right Toolbar: Search (md+), Pending Bell, Profile Menu */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <LanguageSelector />
              <div className="relative hidden md:block w-52 xl:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#777777]" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => onGlobalSearchChange(e.target.value)}
                  placeholder={t('Quick search records…')}
                  aria-label={t('Quick search admin records')}
                  className="w-full rounded-lg border border-[#EAEAEA] bg-[#F8F8F6] py-1.5 pl-8 pr-3 text-xs text-[#111111] placeholder:text-[#777777] focus:border-[#C9A227] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => onTabChange('approvals' as T)}
                aria-label={`${pendingCount} pending approvals`}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#EAEAEA] bg-white text-[#111111] hover:border-[#C9A227] hover:text-[#8C6D11] cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {pendingCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#C9A227] px-1 text-[9.5px] font-extrabold text-[#111111] tabular-nums shadow-xs">
                    {pendingCount > 9 ? '9+' : pendingCount}
                  </span>
                )}
              </button>

              {/* Profile Menu Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((o) => !o)}
                  aria-expanded={profileOpen}
                  className="flex items-center gap-2 rounded-lg border border-[#EAEAEA] bg-white px-2 py-1.5 sm:px-2.5 text-xs font-semibold text-[#111111] hover:border-[#C9A227] cursor-pointer"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#111111] text-[10.5px] font-bold text-[#E4C76B]">
                    {getInitials(user.fullName)}
                  </span>
                  <span className="hidden sm:inline max-w-[110px] truncate">
                    {user.fullName.split(' ')[0]}
                  </span>
                  <ChevronDown
                    className={`hidden sm:block h-3.5 w-3.5 text-[#777777] transition-transform duration-200 ${
                      profileOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {profileOpen && (
                  <>
                    <div
                      aria-hidden="true"
                      className="fixed inset-0 z-40"
                      onClick={() => setProfileOpen(false)}
                    />
                    <div className="anim-slide-down absolute right-0 z-50 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-xl border border-[#EAEAEA] bg-white py-1.5 shadow-xl">
                      <div className="border-b border-[#EAEAEA] px-4 py-2.5">
                        <p className="text-sm font-bold text-[#111111] truncate">{user.fullName}</p>
                        <p className="text-xs text-[#777777] truncate">{user.email}</p>
                        <span className="mt-1.5 inline-block rounded border border-[#C9A227]/35 bg-[#C9A227]/12 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#8C6D11]">
                          {statusLabel(user.role)}
                        </span>
                      </div>
                      <Link
                        to="/"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#F8F8F6]"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-[#777777]" />
                        {t('View Public Website')}
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          onTabChange('cms' as T);
                        }}
                        className="flex w-full items-center gap-2 px-4 py-2 text-left text-xs font-medium text-[#111111] hover:bg-[#F8F8F6] cursor-pointer"
                      >
                        {t('Company Settings')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          onRequestSignOut();
                        }}
                        className="mt-1 flex w-full items-center gap-2 border-t border-[#EAEAEA] px-4 py-2 text-left text-xs font-semibold text-[#DC3545] hover:bg-[#DC3545]/5 cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Mobile Quick Search Bar Row */}
          {pageSubtitle && (
            <div className="hidden lg:block border-t border-[#F1F1ED] bg-[#FAF9F7] px-8 py-1.5">
              <p className="text-xs text-[#777777]">{pageSubtitle}</p>
            </div>
          )}
        </header>

        {/* Workspace Scroll Container */}
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
