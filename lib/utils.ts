import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Format numbers in South Asian / Nepalese lakhs & crores format (e.g. 8,12,230)
 */
export function formatNepalCurrency(val: number, showSymbol = true): string {
  const isNegative = val < 0;
  const absVal = Math.abs(val);
  const fixed = absVal.toFixed(2);
  const [integerPart, decimalPart] = fixed.split('.');

  // South Asian formatting logic
  let lastThree = integerPart.substring(integerPart.length - 3);
  const otherNumbers = integerPart.substring(0, integerPart.length - 3);
  if (otherNumbers !== '') {
    lastThree = ',' + lastThree;
  }
  const formattedInt = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;
  const result = `${formattedInt}.${decimalPart}`;

  const prefix = isNegative ? '-Rs. ' : 'Rs. ';
  return showSymbol ? `${prefix}${result}` : (isNegative ? `-${result}` : result);
}

/**
 * Mask amounts dynamically with 5 X's: 'Rs. XXXXX' (or '-Rs. XXXXX')
 */
export function maskCurrency(val?: number | null, isHidden = true, withDecimals = false): string {
  if (!isHidden) return formatNepalCurrency(val || 0);
  if (val !== undefined && val !== null && val < 0) {
    return '-Rs. XXXXX';
  }
  return 'Rs. XXXXX';
}

/**
 * Formats raw transaction names from APIs into clean, title-cased labels
 */
export function formatTransactionTitle(rawTitle?: string | null, fallback = 'Transaction'): string {
  if (!rawTitle || typeof rawTitle !== 'string') return fallback;
  const cleaned = rawTitle.trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  if (!cleaned) return fallback;

  const uppercaseAcronyms = new Set([
    'NEA', 'ISP', 'NTC', 'NCELL', 'VAT', 'SMS', 'ATM', 'POS', 'QR', 'IPS', 'OTP', 'CR', 'DR', 'ID', 'VIP', 'KYC'
  ]);

  return cleaned
    .split(' ')
    .map(word => {
      const upper = word.toUpperCase();
      if (uppercaseAcronyms.has(upper)) return upper;
      if (word.length <= 1) return word.toUpperCase();
      if (/^[A-Z][a-z]+[A-Z]/.test(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}


/**
 * Short amount for chart axes and dense labels, in the South Asian system:
 * 950 -> "Rs 950", 45,000 -> "Rs 45K", 1,25,000 -> "Rs 1.3L", 2,50,00,000 -> "Rs 2.5Cr".
 * Exact amounts belong in tooltips and lists (formatNepalCurrency).
 */
export function formatCompactNepalCurrency(val: number, isHidden = false): string {
  if (isHidden) return 'Rs ••';
  const sign = val < 0 ? '−' : '';
  const abs = Math.abs(val);
  const trim = (n: number) => (n >= 10 ? Math.round(n).toString() : n.toFixed(1).replace(/\.0$/, ''));
  let body: string;
  if (abs >= 1e7) body = `${trim(abs / 1e7)}Cr`;
  else if (abs >= 1e5) body = `${trim(abs / 1e5)}L`;
  else if (abs >= 1e3) body = `${trim(abs / 1e3)}K`;
  else body = Math.round(abs).toString();
  return `${sign}Rs ${body}`;
}

/** "just now", "5m ago", "3h ago", "2d ago" — for last-synced timestamps. */
export function formatTimeAgo(date?: string | Date | null): string | null {
  if (!date) return null;
  const t = new Date(date).getTime();
  if (Number.isNaN(t)) return null;
  const mins = Math.round((Date.now() - t) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days < 30 ? `${days}d ago` : new Date(t).toLocaleDateString();
}
