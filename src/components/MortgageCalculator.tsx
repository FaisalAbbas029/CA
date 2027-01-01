import { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import { calculateMortgage, formatCurrency } from '../utils/propertyMath';
import { useTranslation } from '../context/LocaleContext';

export function MortgageCalculator({
  initialPrice,
  currency = 'USD',
}: {
  initialPrice: number;
  currency?: string;
}) {
  const { t } = useTranslation();
  const [price, setPrice] = useState(Math.round(initialPrice) || 500000);
  const [downPct, setDownPct] = useState(20);
  const [rate, setRate] = useState(6.25);
  const [years, setYears] = useState(30);

  const result = useMemo(
    () => calculateMortgage(price, downPct, rate, years),
    [price, downPct, rate, years],
  );

  return (
    <section className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-4 sm:p-6">
      <div className="flex items-center gap-2">
        <Calculator className="h-5 w-5 text-[#C9A227]" />
        <h3 className="text-lg font-bold text-[#111111]">{t('Mortgage & Installment Estimator')}</h3>
      </div>
      <p className="mt-1 text-sm text-[#777777]">
        {t('Estimate monthly principal and interest payments based on your financing terms.')}
      </p>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block">
          <span className="text-xs font-semibold text-[#111111]">{t('Property Price')} ({currency})</span>
          <input
            type="number"
            min={0}
            step={5000}
            value={price}
            onChange={(e) => setPrice(Number(e.target.value) || 0)}
            className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] tabular-nums focus:border-[#252525] focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-[#111111]">{t('Down Payment (%)')}</span>
          <input
            type="number"
            min={0}
            max={95}
            step={1}
            value={downPct}
            onChange={(e) => setDownPct(Number(e.target.value) || 0)}
            className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] tabular-nums focus:border-[#252525] focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-[#111111]">{t('Annual Rate (%)')}</span>
          <input
            type="number"
            min={0}
            max={25}
            step={0.1}
            value={rate}
            onChange={(e) => setRate(Number(e.target.value) || 0)}
            className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] tabular-nums focus:border-[#252525] focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-[#111111]">{t('Term (Years)')}</span>
          <select
            value={years}
            onChange={(e) => setYears(Number(e.target.value))}
            className="mt-1.5 w-full rounded-md border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-sm text-[#111111] tabular-nums focus:border-[#252525] focus:outline-none"
          >
            {[10, 15, 20, 25, 30].map((term) => (
              <option key={term} value={term}>{term} {t('years')}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#EAEAEA] pt-5 lg:grid-cols-4">
        <div>
          <p className="text-xs text-[#777777]">{t('Est. Monthly Payment')}</p>
          <p className="mt-1 text-xl sm:text-2xl font-extrabold text-[#111111] tabular-nums break-words">
            {formatCurrency(result.monthlyPayment, currency)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#777777]">{t('Down Payment')}</p>
          <p className="mt-1 text-base font-bold text-[#111111] tabular-nums">
            {formatCurrency(result.downPaymentAmount, currency)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#777777]">{t('Loan Principal')}</p>
          <p className="mt-1 text-base font-bold text-[#111111] tabular-nums">
            {formatCurrency(result.loanAmount, currency)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#777777]">{t('Total Interest')}</p>
          <p className="mt-1 text-base font-bold text-[#111111] tabular-nums">
            {formatCurrency(result.totalInterest, currency)}
          </p>
        </div>
      </div>
    </section>
  );
}
