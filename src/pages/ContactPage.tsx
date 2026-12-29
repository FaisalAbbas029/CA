import { useState, type FormEvent } from 'react';
import { Clock, ExternalLink, Globe, Mail, MapPin, Phone } from 'lucide-react';
import { LocationMap } from '../components/LocationMap';
import { Reveal } from '../components/Motion';
import { useAuth } from '../context/AuthContext';
import { optionalAuthFetch } from '../lib/firebase';
import { useSeoMeta } from '../utils/seo';

export function ContactPage() {
  const { settings, user, notify } = useAuth();
  const brand = settings?.brand;
  const siteName = brand?.siteName || 'CHAUDHAR AZHAR UNIPESSOAL LDA';

  useSeoMeta({
    title: 'Contact Us',
    description: `Contact ${siteName} regarding property sales, rentals, leasing, or advisory inquiries in Lisboa, Portugal.`,
  });

  const [name, setName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await optionalAuthFetch('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || 'Please check your message fields.', 'error');
        return;
      }
      setSubmitted(true);
      setSubject('');
      setMessage('');
      notify('Message received. Our team will follow up shortly.', 'success');
    } catch {
      notify('Unable to submit contact request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <Reveal>
        <div className="border-b border-[#EAEAEA] pb-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8C6D11]">
            {siteName}
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-[#111111]">Contact Us</h1>
          <p className="mt-2 text-sm text-[#777777]">
            Send an inquiry regarding property acquisition, rentals, management, or general assistance.
          </p>
        </div>
      </Reveal>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <Reveal className="lg:col-span-7" delayMs={60}>
          <div className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6 sm:p-8">
            <h2 className="text-xl font-bold text-[#111111]">Send a Message</h2>
            {submitted ? (
              <div className="anim-fade-up mt-4 rounded-md border border-[#219653]/30 bg-[#219653]/5 p-5 text-sm text-[#111111]">
                Your message has been saved in our inquiry queue. Follow-up will be sent to {email}.
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="mt-3 block text-xs font-semibold text-[#8C6D11] hover:text-[#111111] cursor-pointer"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-semibold text-[#111111]">Full Name *</span>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2.5 text-sm focus:border-[#C9A227] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-[#111111]">Email Address *</span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2.5 text-sm focus:border-[#C9A227] focus:outline-none"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-semibold text-[#111111]">Phone Number</span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2.5 text-sm focus:border-[#C9A227] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-[#111111]">Subject *</span>
                    <input
                      type="text"
                      required
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Property inquiry, rental, management..."
                      className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2.5 text-sm focus:border-[#C9A227] focus:outline-none"
                    />
                  </label>
                </div>
                <label className="block">
                  <span className="text-xs font-semibold text-[#111111]">Message *</span>
                  <textarea
                    rows={5}
                    required
                    minLength={10}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share how our team can assist you..."
                    className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2.5 text-sm focus:border-[#C9A227] focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-[#C9A227] px-6 py-2.5 text-sm font-bold text-[#111111] hover:bg-[#E4C76B] disabled:opacity-60 cursor-pointer transition-colors"
                >
                  {submitting ? 'Submitting...' : 'Submit Message'}
                </button>
              </form>
            )}
          </div>
        </Reveal>

        <Reveal className="space-y-6 lg:col-span-5" delayMs={120}>
          <div className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#111111]">{siteName}</h2>
            <div className="flex items-start gap-3 text-sm text-[#111111]">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#C9A227]" />
              <div>
                <p>{brand?.officeAddress || 'Avenida da Liberdade, Nº 144, 2º Dto, 1250-146 Lisboa, Portugal'}</p>
                <p className="text-xs text-[#777777] mt-0.5">Source: public corporate registry records</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm text-[#111111]">
              <Phone className="h-5 w-5 shrink-0 text-[#C9A227]" />
              <span>
                {brand?.contactPhone || <span className="text-[#777777] italic">Awaiting confirmation (configurable in Admin Panel)</span>}
              </span>
            </div>
            <div className="flex items-center gap-3 text-sm text-[#111111]">
              <Mail className="h-5 w-5 shrink-0 text-[#C9A227]" />
              <span>
                {brand?.contactEmail || <span className="text-[#777777] italic">Awaiting confirmation (configurable in Admin Panel)</span>}
              </span>
            </div>
            <div className="flex items-center gap-3 text-sm text-[#111111]">
              <Clock className="h-5 w-5 shrink-0 text-[#C9A227]" />
              <span>
                {brand?.businessHours || <span className="text-[#777777] italic">Business hours awaiting confirmation</span>}
              </span>
            </div>
            {brand?.websiteUrl && (
              <div className="flex items-center gap-3 text-sm text-[#111111]">
                <Globe className="h-5 w-5 shrink-0 text-[#C9A227]" />
                <a href={brand.websiteUrl} target="_blank" rel="noreferrer" className="text-[#8C6D11] hover:underline truncate">
                  {brand.websiteUrl}
                </a>
              </div>
            )}
            {brand?.googleBusinessProfileUrl && (
              <div className="pt-2 border-t border-[#EAEAEA]">
                <a
                  href={brand.googleBusinessProfileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8C6D11] hover:text-[#111111]"
                >
                  Open Google Business Profile <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>

          <LocationMap
            address={brand?.officeAddress || 'Avenida da Liberdade, Nº 144, 2º Dto, 1250-146 Lisboa, Portugal'}
            city={brand?.city || 'Lisboa'}
            latitude={brand?.latitude ?? 38.71937}
            longitude={brand?.longitude ?? -9.14415}
            title="Registered Office Location"
          />
        </Reveal>
      </div>
    </div>
  );
}
