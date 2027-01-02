import { useRef, useState, type FormEvent } from 'react';
import { Clock, ExternalLink, FileText, Globe, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { LocationMap } from '../components/LocationMap';
import { Reveal } from '../components/Motion';
import { useAuth } from '../context/AuthContext';
import { LocalizedContent, useTranslation } from '../context/LocaleContext';
import { optionalAuthFetch } from '../lib/firebase';
import {
  BUSINESS_EMAIL,
  BUSINESS_WHATSAPP_PHONE,
  KAINAT_WHATSAPP_PHONE,
  KAINAT_WHATSAPP_URL,
  buildInquiryMessageText,
} from '../utils/inquiryMessage';
import { buildWhatsAppUrl } from '../utils/propertyMath';
import { useSeoMeta } from '../utils/seo';

const BUSINESS_HOURS = [
  { day: 'Saturday', hours: 'Closed' },
  { day: 'Sunday', hours: 'Closed' },
  { day: 'Monday', hours: '9 AM - 6 PM' },
  { day: 'Tuesday', hours: '9 AM - 6 PM' },
  { day: 'Wednesday', hours: '9 AM - 6 PM' },
  { day: 'Thursday', hours: '9 AM - 6 PM' },
  { day: 'Friday', hours: '9 AM - 6 PM' },
] as const;

export function ContactPage() {
  const { settings, user, notify } = useAuth();
  const { t } = useTranslation();
  const brand = settings?.brand;
  const siteName = brand?.siteName || 'CHAUDHARY AZHAR UNIPESSOAL LDA';
  const contactPhone = BUSINESS_WHATSAPP_PHONE;
  const contactEmail = BUSINESS_EMAIL;
  const whatsappUrl = `https://wa.me/${contactPhone.replace(/\D/g, '')}`;

  useSeoMeta({
    title: t('Contact Us'),
    description: `Contact ${siteName} regarding property sales, rentals, leasing, or advisory inquiries in Lisboa, Portugal.`,
  });

  const [name, setName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [deliveryError, setDeliveryError] = useState<string | null>(null);
  const [website, setWebsite] = useState('');
  const [whatsappFallbackUrl, setWhatsappFallbackUrl] = useState<string | null>(null);
  const submitInFlight = useRef(false);

  const buildManualWhatsAppFallback = () =>
    buildWhatsAppUrl(
      BUSINESS_WHATSAPP_PHONE,
      buildInquiryMessageText({
        inquiryType: 'contact',
        name,
        email,
        phone,
        subject,
        message,
        submittedAt: new Date(),
      }),
    );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitInFlight.current) return;
    submitInFlight.current = true;
    setWhatsappFallbackUrl(null);
    setSubmitting(true);
    try {
      const res = await optionalAuthFetch('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, subject, message, website }),
      });
      const data = await res.json().catch(() => ({}));
      const serverFallback = data.notifications?.whatsappFallbackUrl;
      const hasWhatsAppStatus = typeof data.notifications?.whatsapp === 'string';
      if (typeof serverFallback === 'string') {
        setWhatsappFallbackUrl(serverFallback);
      } else if (!hasWhatsAppStatus && res.status >= 500) {
        setWhatsappFallbackUrl(buildManualWhatsAppFallback());
      }
      if (!res.ok) {
        if (typeof serverFallback === 'string' || res.status >= 500) {
          setDeliveryError(data.error || 'Unable to deliver your inquiry email. Please use WhatsApp to contact our team.');
        }
        notify(t(data.error || 'Please check your message fields.'), 'error');
        return;
      }
      setDeliveryError(null);
      setSubmitted(true);
      setSubject('');
      setMessage('');
      notify(t('Message received. Our team will follow up shortly.'), 'success');
    } catch {
      setWhatsappFallbackUrl(buildManualWhatsAppFallback());
      notify(t('Unable to submit contact request.'), 'error');
    } finally {
      submitInFlight.current = false;
      setSubmitting(false);
    }
  };

  return (
    <LocalizedContent>
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <Reveal>
        <div className="border-b border-[#EAEAEA] pb-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8C6D11]">
            {siteName}
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-[#111111]">{t('Contact Us')}</h1>
          <p className="mt-2 text-sm text-[#777777]">
            {t('Send an inquiry regarding property acquisition, rentals, management, or general assistance.')}
          </p>
        </div>
      </Reveal>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-flow-row-dense lg:grid-cols-12">
        <Reveal className="lg:col-span-7 lg:col-start-6" delayMs={60}>
          <div className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6 sm:p-8">
            <h2 className="text-xl font-bold text-[#111111]">{t('Send a Message')}</h2>
            {submitted ? (
              <div className="anim-fade-up mt-4 rounded-md border border-[#219653]/30 bg-[#219653]/5 p-5 text-sm text-[#111111]">
                {t('Thank you, your message has been sent to our team. We will contact you at')} {email}.
                {whatsappFallbackUrl && (
                  <a
                    href={whatsappFallbackUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex rounded-md bg-[#219653] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1B7E45]"
                  >
                    {t('Send these details via WhatsApp')}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="mt-3 block text-xs font-semibold text-[#8C6D11] hover:text-[#111111] cursor-pointer"
                >
                  {t('Send another message')}
                </button>
              </div>
            ) : deliveryError ? (
              <div role="alert" className="mt-4 rounded-md border border-[#DC3545]/30 bg-[#DC3545]/5 p-5 text-sm text-[#111111]">
                <p>{t(deliveryError)}</p>
                {whatsappFallbackUrl && (
                  <a
                    href={whatsappFallbackUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex rounded-md bg-[#219653] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1B7E45]"
                  >
                    {t('Send these details via WhatsApp')}
                  </a>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <label className="pointer-events-none absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true">
                  {t('Website')}
                  <input
                    type="text"
                    name="website"
                    autoComplete="off"
                    tabIndex={-1}
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </label>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-semibold text-[#111111]">{t('Full Name *')}</span>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2.5 text-sm focus:border-[#C9A227] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-[#111111]">{t('Email Address *')}</span>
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
                    <span className="text-xs font-semibold text-[#111111]">{t('Phone Number')}</span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2.5 text-sm focus:border-[#C9A227] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-[#111111]">{t('Subject *')}</span>
                    <input
                      type="text"
                      required
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder={t('Property inquiry, rental, management...')}
                      className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2.5 text-sm focus:border-[#C9A227] focus:outline-none"
                    />
                  </label>
                </div>
                <label className="block">
                  <span className="text-xs font-semibold text-[#111111]">{t('Message *')}</span>
                  <textarea
                    rows={5}
                    required
                    minLength={10}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={t('Share how our team can assist you...')}
                    className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2.5 text-sm focus:border-[#C9A227] focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-[#C9A227] px-6 py-2.5 text-sm font-bold text-[#111111] hover:bg-[#E4C76B] disabled:opacity-60 cursor-pointer transition-colors"
                >
                  {submitting ? t('Submitting...') : t('Submit Message')}
                </button>
                {whatsappFallbackUrl && (
                  <a
                    href={whatsappFallbackUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex rounded-md bg-[#219653] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1B7E45]"
                  >
                    {t('Send these details via WhatsApp')}
                  </a>
                )}
              </form>
            )}
          </div>
        </Reveal>

        <Reveal className="space-y-6 lg:col-span-5 lg:col-start-1" delayMs={120}>
          <div className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#111111]">{siteName}</h2>
            <div className="flex items-start gap-3 text-sm text-[#111111]">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#C9A227]" />
              <div>
                <p>{brand?.officeAddress || 'Avenida da Liberdade, Nº 144, 2º Dto, 1250-146 Lisboa, Portugal'}</p>
                <p className="text-xs text-[#777777] mt-0.5">{t('Source: public corporate registry records')}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm text-[#111111]">
              <Phone className="h-5 w-5 shrink-0 text-[#C9A227]" />
              <a
                href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`}
                className="break-words hover:text-[#8C6D11] hover:underline"
              >
                {contactPhone}
              </a>
            </div>
            <div className="flex items-center gap-3 text-sm text-[#111111]">
              <MessageCircle className="h-5 w-5 shrink-0 text-[#25D366]" aria-hidden="true" />
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="break-words hover:text-[#1B7E45] hover:underline"
              >
                WhatsApp: {contactPhone}
              </a>
            </div>
            <div className="flex items-center gap-3 text-sm text-[#111111]">
              <Mail className="h-5 w-5 shrink-0 text-[#C9A227]" />
              <a
                href={`mailto:${contactEmail}`}
                className="break-all hover:text-[#8C6D11] hover:underline"
              >
                {contactEmail}
              </a>
            </div>
            <div className="flex items-start gap-3 text-sm text-[#111111]">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#C9A227]" />
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold">{t('Business Hours')}</h3>
                <dl className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-xs sm:text-sm">
                  {BUSINESS_HOURS.map(({ day, hours }) => (
                    <div key={day} className="contents">
                      <dt>{t(day)}</dt>
                      <dd className="text-end text-[#777777]" dir="ltr">
                        {hours === 'Closed' ? t(hours) : hours}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm text-[#111111]">
              <Phone className="h-5 w-5 shrink-0 text-[#C9A227]" />
              <a href={`tel:${KAINAT_WHATSAPP_PHONE.replace(/[^\d+]/g, '')}`} className="break-words hover:text-[#8C6D11] hover:underline">
                {t('Kainat')}: {KAINAT_WHATSAPP_PHONE}
              </a>
            </div>
            <div className="flex items-center gap-3 text-sm text-[#111111]">
              <MessageCircle className="h-5 w-5 shrink-0 text-[#25D366]" aria-hidden="true" />
              <a href={KAINAT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="break-words hover:text-[#1B7E45] hover:underline">
                WhatsApp: {t('Kainat')}
              </a>
            </div>
            <div className="flex items-start gap-3 text-sm text-[#111111]">
              <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[#C9A227]" />
              <div>
                <h3 className="font-semibold">{t('Company License Number')}</h3>
                <p className="text-xs text-[#777777]">{t('Pending client information')}</p>
              </div>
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
                  {t('Open Google Business Profile')} <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>

          <LocationMap
            address={brand?.officeAddress || 'Avenida da Liberdade, Nº 144, 2º Dto, 1250-146 Lisboa, Portugal'}
            city={brand?.city || 'Lisboa'}
            latitude={brand?.latitude ?? 38.71937}
            longitude={brand?.longitude ?? -9.14415}
            title={t('Registered Office Location')}
          />
        </Reveal>
      </div>
    </div>
    </LocalizedContent>
  );
}
