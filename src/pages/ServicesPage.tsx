import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Home, KeyRound, ShieldCheck } from 'lucide-react';
import { Reveal } from '../components/Motion';
import { useAuth } from '../context/AuthContext';
import { LocalizedContent, useTranslation } from '../context/LocaleContext';
import { useSeoMeta } from '../utils/seo';

export function ServicesPage() {
  const { settings } = useAuth();
  const { t } = useTranslation();
  const siteName = settings?.brand.siteName || 'CHAUDHARY AZHAR UNIPESSOAL LDA';

  useSeoMeta({
    title: 'Real Estate Services',
    description:
      'Explore purchase, sale, leasing, rental, property management, and accommodation services by CHAUDHARY AZHAR UNIPESSOAL LDA.',
  });

  const services = [
    {
      icon: Home,
      title: 'Purchase & Sale of Real Estate',
      description:
        'Structured discovery, property documentation review, and inquiry coordination for residential homes, villas, apartments, land, and commercial assets.',
    },
    {
      icon: KeyRound,
      title: 'Leasing & Rentals',
      description:
        'Dedicated search and inquiry workflows for long-term residential and commercial rental properties across configured locations.',
    },
    {
      icon: Building2,
      title: 'Property Management',
      description:
        'Centralized listing submission, approval tracking, status management, and ongoing portfolio administration for property owners.',
    },
    {
      icon: ShieldCheck,
      title: 'Accommodation & Client Support',
      description:
        'Direct inquiry channels supporting furnished short-term accommodation inquiries, viewing requests, and advisor follow-up.',
    },
  ];

  return (
    <LocalizedContent>
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      <Reveal>
        <section className="max-w-3xl border-b border-[#EAEAEA] pb-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8C6D11]">
            {siteName}
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#111111]">
            {t('Real Estate Services')}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#777777]">
            {t(settings?.about.servicesNote ||
              'Core real estate activities aligned with publicly registered business operations: acquisition and sale, leasing and rental, property management, and accommodation inquiries.')}
          </p>
        </section>
      </Reveal>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {services.map((svc, idx) => (
          <Reveal key={svc.title} delayMs={idx * 75}>
            <div className="group h-full rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-7 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-[#C9A227]/45 hover:shadow-md">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-[#111111] text-[#E4C76B] transition-transform duration-300 group-hover:scale-105">
                <svc.icon className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-lg font-bold text-[#111111]">{t(svc.title)}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#777777]">{t(svc.description)}</p>
            </div>
          </Reveal>
        ))}
      </section>

      <Reveal>
        <section className="rounded-lg bg-[#111111] p-8 text-white sm:p-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between border border-[#C9A227]/30">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold tracking-tight">{t('Have a property requirement or question?')}</h2>
            <p className="mt-2 text-sm text-white/75">
              {t('Submit a direct message through our contact portal or publish a property using the guided submission workflow.')}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/contact"
              className="group inline-flex items-center gap-2 rounded-md bg-[#C9A227] px-5 py-2.5 text-sm font-bold text-[#111111] hover:bg-[#E4C76B] transition-colors"
            >
              {t('Contact Us')} <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/properties"
              className="rounded-md border border-white/25 px-5 py-2.5 text-sm font-semibold text-white hover:border-[#E4C76B] hover:text-[#E4C76B] transition-colors"
            >
              {t('Browse Properties')}
            </Link>
          </div>
        </section>
      </Reveal>
    </div>
    </LocalizedContent>
  );
}
