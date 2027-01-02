import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Bell,
  Clock,
  Heart,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  SearchCheck,
  Trash2,
  User,
} from 'lucide-react';
import { AnimatedCounter } from '../components/Motion';
import { PropertyCard } from '../components/PropertyCard';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import type {
  InquiryItem,
  NotificationItem,
  PropertySummary,
  SavedSearchItem,
} from '../types';
import { formatArea, statusLabel } from '../utils/propertyMath';
import { LocalizedContent, useTranslation } from '../context/LocaleContext';

type TabKey =
  | 'overview'
  | 'profile'
  | 'favorites'
  | 'inquiries'
  | 'compare'
  | 'recent'
  | 'alerts'
  | 'notifications';

export function CustomerDashboard() {
  const { user, loading: authLoading, signOut, refreshUser, notify } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [tab, setTab] = useState<TabKey>('overview');
  const [metrics, setMetrics] = useState({
    favorites: 0,
    inquiries: 0,
    alerts: 0,
    recentlyViewed: 0,
    unreadNotifications: 0,
  });
  const [favorites, setFavorites] = useState<PropertySummary[]>([]);
  const [compareList, setCompareList] = useState<PropertySummary[]>([]);
  const [recentList, setRecentList] = useState<PropertySummary[]>([]);
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [alerts, setAlerts] = useState<SavedSearchItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Profile form
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadAll = useCallback(async () => {
    if (!user) return;
    try {
      const [ov, fav, cmp, rv, inq, al, nt] = await Promise.all([
        authFetch('/api/dashboard/overview').then((r) => r.json()),
        authFetch('/api/favorites').then((r) => r.json()),
        authFetch('/api/compare').then((r) => r.json()),
        authFetch('/api/recently-viewed').then((r) => r.json()),
        authFetch('/api/inquiries').then((r) => r.json()),
        authFetch('/api/alerts').then((r) => r.json()),
        authFetch('/api/notifications').then((r) => r.json()),
      ]);
      if (ov.metrics) setMetrics(ov.metrics);
      setFavorites(fav.properties || []);
      setCompareList(cmp.properties || []);
      setRecentList(rv.properties || []);
      setInquiries(inq.inquiries || []);
      setAlerts(al.alerts || []);
      setNotifications(nt.notifications || []);
    } catch {
      notify('Unable to load some dashboard data.', 'error');
    }
  }, [user, notify]);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone || '');
      setBio(user.bio || '');
      void loadAll();
    }
  }, [user, loadAll]);

  if (authLoading) {
    return <div className="mx-auto max-w-7xl px-4 py-16"><div className="h-64 rounded-lg skeleton-shimmer border border-[#EAEAEA]" /></div>;
  }

  if (!user) {
    return (
      <LocalizedContent>
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#111111]">Sign in to access your dashboard</h1>
        <p className="mt-2 text-sm text-[#777777]">Manage favorites, inquiries, comparisons, and property alerts.</p>
        <Link to="/login?redirect=/dashboard" className="mt-5 inline-block rounded-md bg-[#C9A227] px-5 py-2.5 text-sm font-semibold text-[#111111] font-bold">
          Sign In
        </Link>
      </div>
      </LocalizedContent>
    );
  }

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, phone, bio }),
      });
      if (!res.ok) {
        notify('Unable to save profile.', 'error');
        return;
      }
      await refreshUser();
      notify('Profile updated.', 'success');
    } finally {
      setSavingProfile(false);
    }
  };

  const removeCompare = async (propertyId: number) => {
    await authFetch(`/api/compare/${propertyId}`, { method: 'DELETE' });
    setCompareList((prev) => prev.filter((p) => p.id !== propertyId));
  };

  const deleteAlert = async (id: number) => {
    await authFetch(`/api/alerts/${id}`, { method: 'DELETE' });
    setAlerts((prev) => prev.filter((a) => a.id !== id));
    notify('Property alert deleted.', 'info');
  };

  const markAllRead = async () => {
    await authFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setMetrics((m) => ({ ...m, unreadNotifications: 0 }));
  };

  const markNotificationRead = async (id: number) => {
    const res = await authFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    if (!res.ok) return;
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setMetrics((m) => ({ ...m, unreadNotifications: Math.max(0, m.unreadNotifications - 1) }));
  };

  const buildAlertQuery = (criteria: Record<string, unknown> | null | undefined) => {
    const qs = new URLSearchParams();
    if (!criteria || typeof criteria !== 'object') return '/properties';
    Object.entries(criteria).forEach(([k, v]) => {
      if (v !== null && v !== undefined && String(v).trim() !== '') {
        qs.set(k, String(v));
      }
    });
    const str = qs.toString();
    return str ? `/properties?${str}` : '/properties';
  };

  const navItems: Array<{ key: TabKey; label: string; icon: typeof LayoutDashboard }> = [
    { key: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'profile', label: 'My Profile', icon: User },
    { key: 'favorites', label: `Favorites (${metrics.favorites})`, icon: Heart },
    { key: 'inquiries', label: `My Inquiries (${metrics.inquiries})`, icon: MessageSquare },
    { key: 'compare', label: `Compare (${compareList.length})`, icon: ArrowLeftRight },
    { key: 'recent', label: 'Recently Viewed', icon: Clock },
    { key: 'alerts', label: `Property Alerts (${metrics.alerts})`, icon: SearchCheck },
    { key: 'notifications', label: `Notifications (${metrics.unreadNotifications})`, icon: Bell },
  ];

  return (
    <LocalizedContent>
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="lg:col-span-3 min-w-0">
          <div className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-3 sm:p-4">
            <div className="border-b border-[#EAEAEA] pb-3 sm:pb-4 mb-2.5 sm:mb-3">
              <p className="text-sm font-bold text-[#111111] truncate">{user.fullName}</p>
              <p className="text-xs text-[#777777] truncate">{user.email}</p>
              <p className="mt-1 text-xs font-medium text-[#252525]">{statusLabel(user.role)}</p>
            </div>
            <nav className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:space-y-1 lg:overflow-visible lg:pb-0" aria-label="Customer dashboard navigation">
              {navItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={`flex shrink-0 lg:w-full items-center gap-2 rounded-md px-3 py-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    tab === item.key
                      ? 'bg-[#111111] text-[#E4C76B]'
                      : 'text-[#111111] hover:bg-[#F8F8F6]'
                  }`}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  navigate('/');
                }}
                className="flex shrink-0 lg:w-full items-center gap-2 rounded-md px-3 py-2 text-xs sm:text-sm font-medium text-[#DC3545] hover:bg-[#F8F8F6] whitespace-nowrap cursor-pointer"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Sign Out</span>
              </button>
            </nav>
          </div>
        </aside>

        {/* Main Content */}
        <main className="lg:col-span-9 min-w-0">
          <div key={tab} className="anim-fade-in space-y-6">
          {tab === 'overview' && (
            <>
              <div>
                <h1 className="text-2xl font-extrabold text-[#111111]">Customer Dashboard</h1>
                <p className="text-sm text-[#777777]">Track saved properties, advisor responses, and alerts.</p>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { label: 'Saved Favorites', value: metrics.favorites },
                  { label: 'Inquiries Sent', value: metrics.inquiries },
                  { label: 'Active Alerts', value: metrics.alerts },
                  { label: 'Recently Viewed', value: metrics.recentlyViewed },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-5 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-[#C9A227]/45 hover:shadow-sm"
                  >
                    <p className="text-xs text-[#777777]">{stat.label}</p>
                    <p className="mt-1 text-2xl font-extrabold text-[#111111] tabular-nums">
                      <AnimatedCounter value={stat.value} />
                    </p>
                  </div>
                ))}
              </div>
              <section className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-[#111111]">Recent Inquiries</h2>
                  <button type="button" onClick={() => setTab('inquiries')} className="text-xs font-semibold text-[#C9A227] cursor-pointer">
                    View all
                  </button>
                </div>
                {inquiries.length === 0 ? (
                  <p className="mt-4 text-sm text-[#777777]">No inquiries submitted yet. Browse listings to reach out to an advisor.</p>
                ) : (
                  <div className="mt-4 divide-y divide-[#EAEAEA]">
                    {inquiries.slice(0, 4).map((inq) => (
                      <div key={inq.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#111111]">{inq.subject || inq.propertyTitle || 'Property Inquiry'}</p>
                          <p className="text-xs text-[#777777]">{new Date(inq.createdAt).toLocaleDateString()} · {statusLabel(inq.status)}</p>
                        </div>
                        {inq.agentResponse && (
                          <span className="text-xs font-semibold text-[#219653]">Advisor Responded</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6 space-y-4">
              <h2 className="text-xl font-bold text-[#111111]">My Profile</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold text-[#111111]">Full Name</span>
                  <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm" />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-[#111111]">Phone Number</span>
                  <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm" />
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-semibold text-[#111111]">Bio / Preferences</span>
                <textarea rows={4} value={bio} onChange={(e) => setBio(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] p-3 text-sm" />
              </label>
              <button type="submit" disabled={savingProfile} className="rounded-md bg-[#111111] px-5 py-2 text-sm font-semibold text-white hover:bg-[#252525] cursor-pointer">
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          )}

          {tab === 'favorites' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#111111]">My Favorites</h2>
              {favorites.length === 0 ? (
                <div className="rounded-lg border border-[#EAEAEA] bg-white p-10 text-center">
                  <p className="text-sm text-[#777777]">You haven't saved any properties yet.</p>
                  <Link to="/properties" className="mt-4 inline-block rounded-md bg-[#111111] px-4 py-2 text-xs font-semibold text-white">Browse Listings</Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {favorites.map((p) => (
                    <PropertyCard key={p.id} property={p} onStatusChange={() => void loadAll()} />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'inquiries' && (
            <div className="rounded-lg border border-[#EAEAEA] bg-white p-6 space-y-4">
              <h2 className="text-xl font-bold text-[#111111]">My Inquiries</h2>
              {inquiries.length === 0 ? (
                <p className="text-sm text-[#777777]">No inquiry records yet.</p>
              ) : (
                <div className="divide-y divide-[#EAEAEA]">
                  {inquiries.map((inq) => (
                    <div key={inq.id} className="py-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#111111]">{inq.subject || inq.propertyTitle || 'Inquiry'}</p>
                        <span className="text-xs font-semibold text-[#252525]">{statusLabel(inq.status)} · {new Date(inq.createdAt).toLocaleDateString()}</span>
                      </div>
                      <p className="text-sm text-[#111111]">{inq.message}</p>
                      {inq.agentResponse && (
                        <div className="rounded-md bg-[#F8F8F6] p-3 text-sm text-[#111111]">
                          <p className="text-xs font-bold text-[#219653]">Advisor Response</p>
                          <p className="mt-1">{inq.agentResponse}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'compare' && (
            <div className="rounded-lg border border-[#EAEAEA] bg-white p-6 space-y-4 overflow-x-auto">
              <h2 className="text-xl font-bold text-[#111111]">Compare Properties</h2>
              {compareList.length === 0 ? (
                <p className="text-sm text-[#777777]">Use the compare icon on any listing card to compare up to 4 properties side by side.</p>
              ) : (
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#EAEAEA]">
                      <th className="py-3 pr-4 text-xs font-semibold text-[#777777]">Specification</th>
                      {compareList.map((p) => (
                        <th key={p.id} className="py-3 px-3 align-top">
                          <Link to={`/properties/${p.slug}`} className="font-bold text-[#111111] hover:text-[#8C6D11]">{p.title}</Link>
                          <button type="button" onClick={() => void removeCompare(p.id)} className="mt-1 block text-xs font-medium text-[#DC3545] cursor-pointer">Remove</button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA] tabular-nums">
                    <tr><td className="py-2.5 text-[#777777]">{t('Price')}</td>{compareList.map((p) => <td key={p.id} className="px-3 font-bold text-[#111111]">{t('Coming Soon')}</td>)}</tr>
                    <tr><td className="py-2.5 text-[#777777]">Location</td>{compareList.map((p) => <td key={p.id} className="px-3">{p.locationCity}</td>)}</tr>
                    <tr><td className="py-2.5 text-[#777777]">Area</td>{compareList.map((p) => <td key={p.id} className="px-3">{formatArea(p.area, p.areaUnit)}</td>)}</tr>
                    <tr><td className="py-2.5 text-[#777777]">Bedrooms</td>{compareList.map((p) => <td key={p.id} className="px-3">{p.bedrooms}</td>)}</tr>
                    <tr><td className="py-2.5 text-[#777777]">Bathrooms</td>{compareList.map((p) => <td key={p.id} className="px-3">{p.bathrooms}</td>)}</tr>
                    <tr><td className="py-2.5 text-[#777777]">Furnishing</td>{compareList.map((p) => <td key={p.id} className="px-3">{statusLabel(p.furnishingStatus)}</td>)}</tr>
                    <tr><td className="py-2.5 text-[#777777]">Amenities</td>{compareList.map((p) => <td key={p.id} className="px-3 text-xs">{p.amenities?.map((a) => a.name).join(', ') || '—'}</td>)}</tr>
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'recent' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#111111]">Recently Viewed</h2>
              {recentList.length === 0 ? (
                <p className="rounded-lg border border-[#EAEAEA] bg-white p-8 text-sm text-[#777777]">No viewing history yet.</p>
              ) : (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {recentList.map((p) => (
                    <PropertyCard key={p.id} property={p} />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'alerts' && (
            <div className="rounded-lg border border-[#EAEAEA] bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-[#111111]">Property Alerts</h2>
                <Link to="/properties" className="text-xs font-semibold text-[#C9A227]">Create from Search</Link>
              </div>
              {alerts.length === 0 ? (
                <p className="text-sm text-[#777777]">No saved search alerts yet. Apply filters on the Properties page and click “Save Search Alert”.</p>
              ) : (
                <div className="divide-y divide-[#EAEAEA]">
                  {alerts.map((al) => (
                    <div key={al.id} className="flex flex-wrap items-center justify-between py-3 gap-4">
                      <div>
                        <p className="text-sm font-bold text-[#111111]">{al.name}</p>
                        <p className="text-xs text-[#777777]">Saved {new Date(al.createdAt).toLocaleDateString()} · Email alerts {al.emailAlerts ? 'enabled' : 'muted'}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Link
                          to={buildAlertQuery(al.criteria)}
                          className="rounded-md border border-[#C9A227]/50 px-3 py-1.5 text-xs font-semibold text-[#8C6D11] hover:bg-[#111111] hover:text-[#E4C76B] transition-colors"
                        >
                          Run search
                        </Link>
                        <button type="button" onClick={() => void deleteAlert(al.id)} aria-label={`Delete alert ${al.name}`} className="text-[#DC3545] hover:opacity-80 cursor-pointer">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'notifications' && (
            <div className="rounded-lg border border-[#EAEAEA] bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-[#111111]">Notifications</h2>
                {notifications.some((n) => !n.isRead) && (
                  <button type="button" onClick={() => void markAllRead()} className="text-xs font-semibold text-[#C9A227] cursor-pointer">
                    Mark all read
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="text-sm text-[#777777]">You're all caught up.</p>
              ) : (
                <div className="divide-y divide-[#EAEAEA]">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`py-3 flex flex-wrap items-start justify-between gap-3 ${n.isRead ? 'opacity-70' : ''}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {!n.isRead && (
                            <span className="h-2 w-2 rounded-full bg-[#C9A227] shrink-0" aria-label="Unread" />
                          )}
                          <p className="text-sm font-bold text-[#111111]">{n.title}</p>
                        </div>
                        <p className="mt-0.5 text-sm text-[#111111]">{n.message}</p>
                        <p className="mt-1 text-xs text-[#777777]">{new Date(n.createdAt).toLocaleString()}</p>
                      </div>
                      {!n.isRead && (
                        <button
                          type="button"
                          onClick={() => void markNotificationRead(n.id)}
                          className="shrink-0 rounded-md border border-[#EAEAEA] px-2.5 py-1 text-xs font-semibold text-[#8C6D11] hover:border-[#C9A227] cursor-pointer"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          </div>
        </main>
      </div>
    </div>
    </LocalizedContent>
  );
}
