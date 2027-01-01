import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Edit3,
  LayoutDashboard,
  MessageSquare,
  PlusCircle,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { AnimatedCounter } from '../components/Motion';
import { PropertyWizard } from '../components/PropertyWizard';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import type { AgentSummary, InquiryItem, PropertySummary } from '../types';
import { formatCurrency, statusLabel } from '../utils/propertyMath';
import { LocalizedContent } from '../context/LocaleContext';

type AgentTab = 'overview' | 'listings' | 'add' | 'inquiries' | 'profile';

export function AgentDashboard() {
  const { user, loading: authLoading, notify } = useAuth();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'add' ? 'add' : 'overview';

  const [tab, setTab] = useState<AgentTab>(initialTab);
  const [editing, setEditing] = useState<PropertySummary | null>(null);
  const [agent, setAgent] = useState<AgentSummary | null>(null);
  const [metrics, setMetrics] = useState({
    totalListings: 0,
    activeListings: 0,
    pendingApprovals: 0,
    totalViews: 0,
    totalFavorites: 0,
    totalInquiries: 0,
  });
  const [listings, setListings] = useState<PropertySummary[]>([]);
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  // Agent profile fields
  const [displayName, setDisplayName] = useState('');
  const [designation, setDesignation] = useState('Property Advisor');
  const [experienceYears, setExperienceYears] = useState('2');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [city, setCity] = useState('');
  const [bio, setBio] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [ov, pr, inq] = await Promise.all([
        authFetch('/api/agent/overview').then((r) => r.json()),
        authFetch('/api/agent/properties').then((r) => r.json()),
        authFetch('/api/agent/inquiries').then((r) => r.json()),
      ]);
      if (ov.metrics) setMetrics(ov.metrics);
      if (ov.agent) {
        setAgent(ov.agent);
        setDisplayName(ov.agent.displayName);
        setDesignation(ov.agent.designation);
        setExperienceYears(String(ov.agent.experienceYears));
        setPhone(ov.agent.phone || '');
        setWhatsapp(ov.agent.whatsapp || '');
        setCity(ov.agent.city || '');
        setBio(ov.agent.bio || '');
      } else {
        setDisplayName(user.fullName);
        setPhone(user.phone || '');
      }
      setListings(pr.properties || []);
      setInquiries(inq.inquiries || []);
    } catch {
      notify('Unable to load agent workspace.', 'error');
    }
  }, [user, notify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (authLoading) {
    return <div className="mx-auto max-w-7xl px-4 py-16"><div className="h-64 rounded-lg skeleton-shimmer border border-[#EAEAEA]" /></div>;
  }

  if (!user) {
    return (
      <LocalizedContent>
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#111111]">Sign in to List & Manage Properties</h1>
        <p className="mt-2 text-sm text-[#777777]">Create an account to submit property listings and track buyer inquiries.</p>
        <Link to="/login?redirect=/agent?tab=add" className="mt-5 inline-block rounded-md bg-[#C9A227] px-5 py-2.5 text-sm font-semibold text-[#111111] font-bold">
          Sign In
        </Link>
      </div>
      </LocalizedContent>
    );
  }

  const handleDelete = async (id: number) => {
    const res = await authFetch(`/api/properties/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setListings((prev) => prev.filter((p) => p.id !== id));
      notify('Listing deleted.', 'info');
    } else {
      notify('Unable to delete listing.', 'error');
    }
  };

  const handleRespond = async (inquiryId: number) => {
    const text = (replyDrafts[inquiryId] || '').trim();
    if (text.length < 2) return;
    const res = await authFetch(`/api/agent/inquiries/${inquiryId}/respond`, {
      method: 'PATCH',
      body: JSON.stringify({ agentResponse: text, status: 'responded' }),
    });
    if (res.ok) {
      notify('Response sent to customer.', 'success');
      void loadData();
    } else {
      notify('Unable to save response.', 'error');
    }
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/agent/profile', {
      method: 'PUT',
      body: JSON.stringify({
        displayName,
        designation,
        experienceYears: Number(experienceYears) || 0,
        phone,
        whatsapp,
        city,
        bio,
      }),
    });
    if (res.ok) {
      notify('Advisor profile saved.', 'success');
      void loadData();
    } else {
      notify('Unable to save advisor profile.', 'error');
    }
  };

  return (
    <LocalizedContent>
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3 min-w-0">
          <div className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-3 sm:p-4">
            <div className="border-b border-[#EAEAEA] pb-3 mb-2">
              <p className="text-sm font-bold text-[#111111]">Agent & Owner Portal</p>
              <p className="text-xs text-[#777777] truncate">{agent?.displayName || user.fullName}</p>
            </div>
            <nav className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:space-y-1 lg:overflow-visible lg:pb-0" aria-label="Agent portal navigation">
              {[
                { key: 'overview', label: 'Overview', icon: LayoutDashboard },
                { key: 'listings', label: `My Properties (${listings.length})`, icon: Building2 },
                { key: 'add', label: editing ? 'Edit Property' : 'Add Property', icon: PlusCircle },
                { key: 'inquiries', label: `Inquiries (${inquiries.length})`, icon: MessageSquare },
                { key: 'profile', label: 'Advisor Profile', icon: UserCheck },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    if (item.key !== 'add') setEditing(null);
                    setTab(item.key as AgentTab);
                  }}
                  className={`flex shrink-0 lg:w-full items-center gap-2 rounded-md px-3 py-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    tab === item.key ? 'bg-[#111111] text-[#E4C76B]' : 'text-[#111111] hover:bg-[#F8F8F6]'
                  }`}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </div>
        </aside>

        <main className="lg:col-span-9 min-w-0">
          <div key={tab} className="anim-fade-in space-y-6">
          {tab === 'overview' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-extrabold text-[#111111]">Listing Performance</h1>
                  <p className="text-sm text-[#777777]">Manage your submissions, views, and buyer inquiries.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setTab('add');
                  }}
                  className="rounded-md bg-[#C9A227] px-4 py-2 text-sm font-bold text-[#111111] hover:bg-[#E4C76B] cursor-pointer transition-colors"
                >
                  + Add New Property
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {[
                  { label: 'Total Listings', value: metrics.totalListings },
                  { label: 'Active Listings', value: metrics.activeListings },
                  { label: 'Pending Review', value: metrics.pendingApprovals },
                  { label: 'Total Views', value: metrics.totalViews },
                  { label: 'Total Favorites', value: metrics.totalFavorites },
                  { label: 'Buyer Inquiries', value: metrics.totalInquiries },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-lg border border-[#EAEAEA] bg-white p-5 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-[#C9A227]/45 hover:shadow-sm"
                  >
                    <p className="text-xs text-[#777777]">{m.label}</p>
                    <p className="mt-1 text-2xl font-extrabold text-[#111111] tabular-nums">
                      <AnimatedCounter value={m.value} />
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'listings' && (
            <div className="min-w-0 rounded-lg border border-[#EAEAEA] bg-white p-4 sm:p-6 overflow-x-auto">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-bold text-[#111111]">My Properties</h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setTab('add');
                  }}
                  className="rounded-md bg-[#C9A227] px-3 py-1.5 text-xs font-bold text-[#111111] cursor-pointer whitespace-nowrap"
                >
                  + New Listing
                </button>
              </div>
              {listings.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#777777]">You have not submitted any properties yet.</p>
              ) : (
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#EAEAEA] text-xs font-semibold text-[#777777]">
                      <th className="py-2.5 pr-4">Listing</th>
                      <th className="py-2.5 px-3">Price</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Views</th>
                      <th className="py-2.5 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA] tabular-nums">
                    {listings.map((p) => (
                      <tr key={p.id} className="transition-colors hover:bg-[#F8F8F6]/70">
                        <td className="py-3 pr-4">
                          <Link to={`/properties/${p.slug}`} className="font-semibold text-[#111111] hover:text-[#8C6D11]">{p.title}</Link>
                          <p className="text-xs text-[#777777] font-mono">{p.referenceCode}</p>
                          {p.rejectionReason && p.status === 'rejected' && (
                            <p className="mt-1 text-xs text-[#DC3545]">Reason: {p.rejectionReason}</p>
                          )}
                        </td>
                        <td className="px-3 font-semibold">{formatCurrency(p.price, p.currency)}</td>
                        <td className="px-3 text-xs font-medium">{statusLabel(p.status)}</td>
                        <td className="px-3 text-xs">{p.viewsCount}</td>
                        <td className="pl-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(p);
                                setTab('add');
                              }}
                              aria-label={`Edit ${p.title}`}
                              className="p-1.5 text-[#111111] hover:text-[#8C6D11] cursor-pointer"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(p.id)}
                              aria-label={`Delete ${p.title}`}
                              className="p-1.5 text-[#DC3545] hover:opacity-80 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'add' && (
            <PropertyWizard
              initialProperty={editing}
              isAdmin={['super_admin', 'admin'].includes(user.role)}
              onSuccess={() => {
                setEditing(null);
                setTab('listings');
                void loadData();
              }}
              onCancel={() => {
                setEditing(null);
                setTab('listings');
              }}
            />
          )}

          {tab === 'inquiries' && (
            <div className="rounded-lg border border-[#EAEAEA] bg-white p-6 space-y-4">
              <h2 className="text-xl font-bold text-[#111111]">Property Inquiries</h2>
              {inquiries.length === 0 ? (
                <p className="text-sm text-[#777777]">No inquiries assigned yet.</p>
              ) : (
                <div className="divide-y divide-[#EAEAEA]">
                  {inquiries.map((inq) => (
                    <div key={inq.id} className="py-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#111111]">
                          {inq.name} · <span className="font-normal text-[#777777]">{inq.email}</span>
                        </p>
                        <span className="text-xs font-semibold text-[#252525]">{statusLabel(inq.status)}</span>
                      </div>
                      <p className="text-xs text-[#777777]">{inq.subject || inq.propertyTitle}</p>
                      <p className="text-sm text-[#111111]">{inq.message}</p>
                      {inq.agentResponse ? (
                        <div className="rounded-md bg-[#F8F8F6] p-3 text-xs text-[#111111]">
                          <strong>Your reply:</strong> {inq.agentResponse}
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={replyDrafts[inq.id] || ''}
                            onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [inq.id]: e.target.value }))}
                            placeholder="Write your reply..."
                            className="flex-1 rounded-md border border-[#EAEAEA] px-3 py-1.5 text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => void handleRespond(inq.id)}
                            className="rounded-md bg-[#111111] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            Send Reply
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={handleProfileSave} className="rounded-lg border border-[#EAEAEA] bg-white p-6 space-y-4">
              <h2 className="text-xl font-bold text-[#111111]">Public Advisor Profile</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block"><span className="text-xs font-semibold">Display Name</span><input type="text" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold">Designation</span><input type="text" required value={designation} onChange={(e) => setDesignation(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold">Phone</span><input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold">WhatsApp Number</span><input type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold">Primary City</span><input type="text" value={city} onChange={(e) => setCity(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm" /></label>
                <label className="block"><span className="text-xs font-semibold">Years Experience</span><input type="number" min={0} value={experienceYears} onChange={(e) => setExperienceYears(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm tabular-nums" /></label>
              </div>
              <label className="block"><span className="text-xs font-semibold">Short Biography</span><textarea rows={4} value={bio} onChange={(e) => setBio(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] p-3 text-sm" /></label>
              <button type="submit" className="rounded-md bg-[#111111] px-5 py-2 text-sm font-semibold text-white hover:bg-[#252525] cursor-pointer">Save Profile</button>
            </form>
          )}
          </div>
        </main>
      </div>
    </div>
    </LocalizedContent>
  );
}
