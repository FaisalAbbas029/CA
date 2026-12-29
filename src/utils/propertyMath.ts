export interface MortgageResult {
  propertyPrice: number;
  downPaymentAmount: number;
  loanAmount: number;
  monthlyPayment: number;
  totalInterest: number;
  totalPayment: number;
}

export function calculateMortgage(
  price: number,
  downPaymentPercent: number,
  annualInterestRatePercent: number,
  termYears: number,
): MortgageResult {
  const safePrice = Number.isFinite(price) && price > 0 ? price : 0;
  const safeDownPct = Math.min(95, Math.max(0, Number.isFinite(downPaymentPercent) ? downPaymentPercent : 20));
  const safeRate = Math.max(0, Number.isFinite(annualInterestRatePercent) ? annualInterestRatePercent : 0);
  const safeYears = Math.min(50, Math.max(1, Number.isFinite(termYears) ? termYears : 30));

  const downPaymentAmount = Math.round((safePrice * safeDownPct) / 100);
  const loanAmount = Math.max(0, safePrice - downPaymentAmount);
  const numPayments = safeYears * 12;

  if (loanAmount === 0) {
    return {
      propertyPrice: safePrice,
      downPaymentAmount,
      loanAmount: 0,
      monthlyPayment: 0,
      totalInterest: 0,
      totalPayment: downPaymentAmount,
    };
  }

  let monthlyPayment = 0;
  if (safeRate === 0) {
    monthlyPayment = loanAmount / numPayments;
  } else {
    const monthlyRate = safeRate / 100 / 12;
    const factor = Math.pow(1 + monthlyRate, numPayments);
    monthlyPayment = (loanAmount * (monthlyRate * factor)) / (factor - 1);
  }

  const roundedMonthly = Math.round(monthlyPayment);
  const totalLoanPaid = roundedMonthly * numPayments;
  const totalInterest = Math.max(0, totalLoanPaid - loanAmount);
  const totalPayment = downPaymentAmount + totalLoanPaid;

  return {
    propertyPrice: safePrice,
    downPaymentAmount,
    loanAmount,
    monthlyPayment: roundedMonthly,
    totalInterest,
    totalPayment,
  };
}

export function formatCurrency(amount: number | string, currency = 'USD'): string {
  const num = typeof amount === 'string' ? Number(amount) : amount;
  if (!Number.isFinite(num)) return '$0';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 0,
    }).format(num);
  } catch {
    return `$${Math.round(num).toLocaleString('en-US')}`;
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'listing';
}

export function buildWhatsAppUrl(phone: string | null | undefined, message: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.length < 7) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function formatArea(area: number | string, unit = 'sq ft'): string {
  const num = typeof area === 'string' ? Number(area) : area;
  if (!Number.isFinite(num)) return `0 ${unit}`;
  return `${Math.round(num).toLocaleString('en-US')} ${unit}`;
}

export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    draft: 'Draft',
    pending: 'Pending Review',
    approved: 'Approved',
    rejected: 'Rejected',
    active: 'Active',
    sold: 'Sold',
    rented: 'Rented',
    expired: 'Expired',
    archived: 'Archived',
    new: 'New',
    in_progress: 'In Progress',
    responded: 'Responded',
    closed: 'Closed',
    furnished: 'Furnished',
    semi_furnished: 'Semi-Furnished',
    unfurnished: 'Unfurnished',
    sale: 'For Sale',
    rent: 'For Rent',
    commercial: 'Commercial',
    super_admin: 'Super Admin',
    admin: 'Admin',
    agent: 'Agent',
    customer: 'Customer',
  };
  return map[status] || status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function parsePositiveIntId(raw: string | string[] | undefined): number | null {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num <= 0) return null;
  return num;
}

export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

