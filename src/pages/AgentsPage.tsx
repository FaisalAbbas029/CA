import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, MessageCircle, Phone } from 'lucide-react';
import { Reveal } from '../components/Motion';
import { SafeImage } from '../components/SafeImage';
import { LocalizedContent, useTranslation } from '../context/LocaleContext';
import type { AgentSummary } from '../types';
import { buildWhatsAppUrl, getInitials } from '../utils/propertyMath';
import { useSeoMeta } from '../utils/seo';

export function AgentsPage() {
  const { t } = useTranslation();
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useSeoMeta({
    title: 'Our Team',
    description:
      'Meet the team at CHAUDHARY AZHAR UNIPESSOAL LDA and find the right company contact for your inquiry.',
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
        <h1 className="text-3xl font-extrabold tracking-tight text-[#111111]">{t('Our Team')}</h1>
        <p className="mt-2 text-sm text-[#777777] max-w-2xl">
          {t('Meet the people supporting our real estate operations and administration.')}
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
          {agents.map((ag, idx) => {
            const whatsappUrl = buildWhatsAppUrl(
              ag.whatsapp || ag.phone,
              `Hello ${ag.displayName}, I would like to contact you.`,
            );
            return (
              <Reveal key={ag.id} delayMs={Math.min(idx, 5) * 65}>
                <article className="flex h-full flex-col rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-6 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-[#C9A227]/45 hover:shadow-md">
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
                        <h2 className="truncate text-lg font-bold text-[#111111]">{ag.displayName}</h2>
                        {ag.isVerified && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#219653]" />}
                      </div>
                      <p className="text-xs font-medium text-[#777777]">{t(ag.designation)}</p>
                    </div>
                  </div>

                  <div className="mt-auto mt-5 space-y-3 border-t border-[#EAEAEA] pt-5 text-xs text-[#111111]">
                    {(ag.phone || whatsappUrl) && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        {ag.phone && (
                          <a href={`tel:${ag.phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-2 hover:text-[#8C6D11]">
                            <Phone className="h-3.5 w-3.5 text-[#777777]" /> {ag.phone}
                          </a>
                        )}
                        {whatsappUrl && (
                          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label={`${t('WhatsApp')} ${ag.displayName}`} className="inline-flex items-center gap-1.5 text-[#1B7E45] hover:underline">
                            <MessageCircle className="h-4 w-4" aria-hidden="true" /> {t('WhatsApp')}
                          </a>
                        )}
                      </div>
                    )}
                    <div className="pt-2">
                      <Link
                        to={`/agents/${ag.slug}`}
                        className="inline-flex w-full items-center justify-center rounded-md bg-[#111111] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#252525]"
                      >
                        {t('View Profile')}
                      </Link>
                    </div>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      )}
    </div>
    </LocalizedContent>
  );
}
