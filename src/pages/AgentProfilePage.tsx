import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { Reveal } from '../components/Motion';
import { PropertyCard } from '../components/PropertyCard';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { optionalAuthFetch } from '../lib/firebase';
import type { AgentSummary, PropertySummary } from '../types';
import { buildWhatsAppUrl, getInitials } from '../utils/propertyMath';

export function AgentProfilePage() {
  const { idOrSlug } = useParams();
  const { user, notify } = useAuth();
  const [agent, setAgent] = useState<AgentSummary | null>(null);
  const [listings, setListings] = useState<PropertySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (user) {
      setName((p) => p || user.fullName);
      setEmail((p) => p || user.email);
      setPhone((p) => p || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    optionalAuthFetch(`/api/agents/${idOrSlug}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        if (!active) return;
        setAgent(data.agent);
        setListings(data.properties || []);
      })
      .catch(() => {
        if (active) setAgent(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [idOrSlug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16">
        <div className="h-64 rounded-lg skeleton-shimmer border border-[#EAEAEA]" />
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#111111]">Advisor not found</h1>
        <Link to="/agents" className="mt-4 inline-block text-sm font-semibold text-[#C9A227]">
          Return to Advisor Directory
        </Link>
      </div>
    );
  }

  const waUrl = buildWhatsAppUrl(agent.whatsapp || agent.phone, `Hello ${agent.displayName}, I would like to discuss a property inquiry.`);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await optionalAuthFetch('/api/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          agentId: agent.id,
          inquiryType: 'agent',
          name,
          email,
          phone,
          subject: `Direct message for ${agent.displayName}`,
          message,
        }),
      });
      if (!res.ok) {
        notify('Please verify your message details.', 'error');
        return;
      }
      setMessage('');
      notify('Your message has been sent to the advisor.', 'success');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Link to="/agents" className="inline-flex items-center gap-1.5 text-sm text-[#777777] hover:text-[#111111]">
        <ArrowLeft className="h-4 w-4" /> All Advisors
      </Link>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-8">
          <Reveal>
            <div className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6 sm:p-8 flex flex-col sm:flex-row gap-6">
            {agent.avatarUrl ? (
              <SafeImage src={agent.avatarUrl} alt={agent.displayName} className="h-28 w-28 shrink-0 rounded-lg object-cover" />
            ) : (
              <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-lg bg-[#111111] text-3xl font-bold text-white">
                {getInitials(agent.displayName)}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-extrabold text-[#111111]">{agent.displayName}</h1>
                {agent.isVerified && <CheckCircle2 className="h-5 w-5 text-[#219653]" />}
              </div>
              <p className="text-sm font-medium text-[#777777]">{agent.designation}</p>
              <p className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#111111] tabular-nums">
                <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-[#C9A227]" /> {agent.city || 'National'}</span>
                <span>{agent.experienceYears} years experience</span>
                <span>{listings.length} active listings</span>
              </p>
              <p className="mt-4 text-sm leading-relaxed text-[#111111]">{agent.bio}</p>
              <div className="mt-4 flex flex-wrap gap-2.5 text-xs font-medium text-[#111111]">
                {agent.phone && (
                  <a href={`tel:${agent.phone.replace(/[^\d+]/g, '')}`} className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-[#EAEAEA] px-3 py-1.5 hover:bg-[#F8F8F6] break-all">
                    <Phone className="h-3.5 w-3.5 shrink-0" /> {agent.phone}
                  </a>
                )}
                <a href={`mailto:${agent.email}`} className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-[#EAEAEA] px-3 py-1.5 hover:bg-[#F8F8F6] break-all">
                  <Mail className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{agent.email}</span>
                </a>
                {waUrl && (
                  <a href={waUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-md bg-[#219653] px-3 py-1.5 text-white hover:bg-[#1B7E45]">
                    <MessageCircle className="h-3.5 w-3.5 shrink-0" /> WhatsApp
                  </a>
                )}
              </div>
            </div>
            </div>
          </Reveal>

          <section>
            <Reveal>
              <h2 className="text-xl font-bold text-[#111111]">Active Listings ({listings.length})</h2>
            </Reveal>
            {listings.length === 0 ? (
              <p className="mt-4 text-sm text-[#777777]">No active listings assigned currently.</p>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
                {listings.map((p, idx) => (
                  <Reveal key={p.id} delayMs={Math.min(idx, 5) * 60}>
                    <PropertyCard property={p} />
                  </Reveal>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="lg:col-span-4">
          <div className="sticky top-24 rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6">
            <h2 className="text-base font-bold text-[#111111]">Contact {agent.displayName.split(' ')[0]}</h2>
            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm" />
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" className="w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm" />
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (optional)" className="w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm" />
              <textarea rows={4} required value={message} onChange={(e) => setMessage(e.target.value)} placeholder="How can we help?" className="w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm" />
              <button type="submit" disabled={sending} className="w-full rounded-md bg-[#C9A227] px-4 py-2.5 text-sm font-semibold text-[#111111] font-bold hover:bg-[#E4C76B] disabled:opacity-60 cursor-pointer">
                {sending ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}
