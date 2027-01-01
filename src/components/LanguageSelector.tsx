import { useTranslation, type Locale } from '../context/LocaleContext';

const locales: Array<{ value: Locale; label: string }> = [
  { value: 'pt', label: 'Português' },
  { value: 'en', label: 'English' },
  { value: 'nl', label: 'Nederlands' },
  { value: 'ar', label: 'العربية' },
];

export function LanguageSelector({ mobile = false }: { mobile?: boolean }) {
  const { locale, setLocale, t } = useTranslation();

  return (
    <label className={mobile ? 'flex items-center justify-between gap-3 px-3 py-2' : 'inline-flex'}>
      {mobile && <span className="text-sm font-medium text-white">{t('Language')}</span>}
      <select
        aria-label={t('Language')}
        value={locale}
        onChange={(event) => setLocale(event.target.value as Locale)}
        className="rounded-md border border-[#C9A227]/45 bg-[#252525] px-2.5 py-2 text-xs font-semibold text-white focus:border-[#E4C76B] focus:outline-none"
      >
        {locales.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  );
}
