import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { Reveal } from '../components/Motion';
import { SafeImage } from '../components/SafeImage';
import { LocalizedContent, useTranslation } from '../context/LocaleContext';
import type { AgentSummary } from '../types';
import { getInitials } from '../utils/propertyMath';
import { useSeoMeta } from '../utils/seo';

export function AgentsPage() {
  const { t } = useTranslation();
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useSeoMeta({
    title: 'Real Estate Advisors',
    description:
      'Connect with real estate advisors at CHAUDHAR AZHAR UNIPESSOAL LDA for residential and commercial acquisitions, leasing, and listings.',
  });

  useEffect(() => {
    fetch('/api/agents')
      .then((r) => r.json())
      .then((data) => setAgents(data.agents || []))
      .catch(() => setError(t('Unable to load advisor directory.')))
      .finally(() => setLoading(false));
  }, [t]);

  return (
    <LocalizedContent>
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-[#EAEAEA] pb-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#111111]">{t('Real Estate Advisors')}</h1>
        <p className="mt-2 text-sm text-[#777777] max-w-2xl">
          {t('Browse verified residential and commercial specialists ready to help with acquisitions, leasing, and property listings.')}
        </p>
      </div>

      {error && (
        <div className="mt-6 rounded-md border border-[#DC3545]/30 bg-[#FFFFFF] p-4 text-sm text-[#DC3545]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-lg border border-[#EAEAEA] skeleton-shimmer" />
          ))}
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {agents.map((ag, idx) => (
            <Reveal key={ag.id} delayMs={Math.min(idx, 5) * 65}>
              <article
                className="flex h-full flex-col rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-[#C9A227]/45 hover:shadow-md"
              >
              <div className="flex items-start gap-4">
                {ag.avatarUrl ? (
                  <SafeImage
                    src={ag.avatarUrl}
                    alt={ag.displayName}
                    className="h-20 w-20 shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-md bg-[#111111] text-xl font-bold text-white">
                    {getInitials(ag.displayName)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-lg font-bold text-[#111111] truncate">{ag.displayName}</h2>
                    {ag.isVerified && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#219653]" />}
                  </div>
                  <p className="text-xs font-medium text-[#777777]">{ag.designation}</p>
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-[#111111] tabular-nums">
                    <MapPin className="h-3.5 w-3.5 text-[#C9A227]" />
                    {ag.city || t('National')} · {ag.experienceYears} {t('years')} · {ag.listingCount ?? 0} {t('active')}
                  </p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#777777] line-clamp-3">{ag.bio}</p>

              <div className="mt-auto pt-5 space-y-2 border-t border-[#EAEAEA] mt-5 text-xs text-[#111111]">
                {ag.phone && (
                  <p className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-[#777777]" /> {ag.phone}
                  </p>
                )}
                <p className="flex items-center gap-2 truncate">
                  <Mail className="h-3.5 w-3.5 text-[#777777]" /> {ag.email}
                </p>
                <div className="pt-2">
                  <Link
                    to={`/agents/${ag.slug}`}
                    className="inline-flex w-full items-center justify-center rounded-md bg-[#111111] px-4 py-2 text-xs font-semibold text-white hover:bg-[#252525] transition-colors"
                  >
                    {t('View Profile & Listings')}
                  </Link>
                </div>
              </div>
              </article>
            </Reveal>
          ))}
        </div>
      )}
    </div>
    </LocalizedContent>
  );
}
