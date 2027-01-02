import { Building2, CheckCircle2, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Reveal } from '../components/Motion';
import { useAuth } from '../context/AuthContext';
import { LocalizedContent, useTranslation } from '../context/LocaleContext';
import { useSeoMeta } from '../utils/seo';

export function AboutPage() {
  const { settings } = useAuth();
  const { t } = useTranslation();
  const about = settings?.about;
  const brand = settings?.brand;
  const siteName = brand?.siteName || 'CHAUDHARY AZHAR UNIPESSOAL LDA';
  const aboutNotice = about?.notice?.includes('demonstration advisor profiles')
    ? null
    : about?.notice;

  useSeoMeta({
    title: 'About Us',
    description:
      about?.intro ||
      `${siteName} operates across real estate purchase and sale, leasing and rental, property management, and accommodation services in Lisboa, Portugal.`,
  });

  return (
    <LocalizedContent>
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      {/* Company Introduction */}
      <Reveal>
        <section className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8C6D11]">
            {t('Company Profile')}
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#111111]">
            {siteName}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#111111]/85">
            {t(about?.intro || 'Residential and commercial real estate sales, rentals, and property management.')}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#777777]">
            {t('Chaudhary Azhar Real Estate was officially registered in 2023 and is committed to providing professional real estate services with a customer-focused approach.')}
          </p>

        {/* Verified Public Registry Card */}
        <div className="mt-6 rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-5 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 text-sm text-[#111111]">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#C9A227]" />
            <div>
              <p className="font-bold">{t('Registered Office Address')}</p>
              <p className="mt-0.5 text-[#777777]">
                {brand?.officeAddress || 'Avenida da Liberdade, Nº 144, 2º Dto, 1250-146 Lisboa, Portugal'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 text-sm text-[#111111]">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#C9A227]" />
            <div>
              <p className="font-bold">{t('Company License Number')}</p>
              <p className="mt-0.5 text-[#777777]">{t('Pending client information')}</p>
            </div>
          </div>
          {brand?.googleBusinessProfileUrl && (
            <a
              href={brand.googleBusinessProfileUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#C9A227]/50 px-3 py-1.5 text-xs font-semibold text-[#8C6D11] hover:bg-[#111111] hover:text-[#E4C76B] transition-colors"
            >
              {t('Google Business Profile')} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {aboutNotice && (
          <p className="mt-4 rounded-md border border-[#EAEAEA] bg-[#FFFFFF] p-4 text-xs leading-relaxed text-[#777777]">
            {t(aboutNotice)}
          </p>
        )}
        </section>
      </Reveal>

      {/* Mission & Vision */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Reveal delayMs={0}>
          <div className="h-full rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-7 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-[#C9A227]/40 hover:shadow-md">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#8C6D11]">01</p>
            <h2 className="mt-1 text-xl font-bold text-[#111111]">{t('Our Mission')}</h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#777777]">
              {t(about?.mission || 'Deliver clear, dependable real estate representation grounded in verified property documentation and responsive client communication.')}
            </p>
          </div>
        </Reveal>
        <Reveal delayMs={90}>
          <div className="h-full rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-7 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-[#C9A227]/40 hover:shadow-md">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#8C6D11]">02</p>
            <h2 className="mt-1 text-xl font-bold text-[#111111]">{t('Our Vision')}</h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#777777]">
              {t(about?.vision || 'Build a trusted, modern property marketplace where buyers, tenants, owners, and advisors can transact with confidence.')}
            </p>
          </div>
        </Reveal>
      </section>

      {/* Values */}
      {about?.values && about.values.length > 0 && (
        <section>
          <Reveal>
            <h2 className="text-2xl font-bold text-[#111111]">{t('Our Values')}</h2>
          </Reveal>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {about.values.map((val, i) => (
              <Reveal key={i} delayMs={i * 70}>
                <div className="h-full rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-5 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-[#C9A227]/40 hover:shadow-md">
                  <CheckCircle2 className="h-5 w-5 text-[#C9A227]" />
                  <h3 className="mt-3 text-base font-bold text-[#111111]">{t(val.title)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#777777]">{t(val.description)}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* Services & Commitment */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Reveal delayMs={0}>
          <div className="h-full rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-7 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-[#C9A227]/40 hover:shadow-md">
            <Building2 className="h-5 w-5 text-[#C9A227]" />
            <h2 className="mt-3 text-xl font-bold text-[#111111]">{t('Our Services')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#777777]">
              {t(about?.servicesNote || 'Purchase and sale of real estate properties, leasing and rental coordination, property management, and accommodation inquiries.')}
            </p>
            <Link
              to="/services"
              className="nav-link-underline mt-4 inline-block text-sm font-semibold text-[#8C6D11] hover:text-[#111111]"
            >
              {t('View detailed services')}
            </Link>
          </div>
        </Reveal>

        <Reveal delayMs={90}>
          <div className="h-full rounded-lg bg-[#111111] border border-[#C9A227]/30 p-7 text-white transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-lg">
            <ShieldCheck className="h-5 w-5 text-[#C9A227]" />
            <h2 className="mt-3 text-xl font-bold">{t('Our Commitment')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/75">
              {t(about?.commitment || 'We prioritize accuracy over assumption. Company details, contact channels, and property records are published only when verified or confirmed by authorized administrators.')}
            </p>
            <Link
              to="/contact"
              className="nav-link-underline mt-4 inline-block text-sm font-semibold text-[#E4C76B] hover:text-white"
            >
              {t('Get in touch')}
            </Link>
          </div>
        </Reveal>
      </section>
    </div>
    </LocalizedContent>
  );
}
