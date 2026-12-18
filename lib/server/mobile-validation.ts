export class MobileError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export function text(value: unknown, max = 200): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new MobileError('Please check the required fields.');
  return value.trim();
}
export function money(value: unknown, allowZero = false): number {
  if (typeof value !== 'number' && typeof value !== 'string') throw new MobileError('Enter a valid amount.');
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || (!allowZero && n === 0) || n > 1e12) throw new MobileError('Enter a valid amount.');
  return Math.round(n * 100) / 100;
}
export function date(value: unknown): string {
  const s = text(value, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(Date.parse(s)) || new Date(s).toISOString().slice(0,10) !== s) throw new MobileError('Enter a valid calendar date.');
  return s;
}
export function choice(value: unknown, options: string[]): string {
  if (typeof value !== 'string' || !options.includes(value)) throw new MobileError('Choose a valid option.');
  return value;
}
export function pageLimit(value: string | null): number {
  const n = Number(value ?? 30);
  if (!Number.isInteger(n) || n < 1 || n > 100) throw new MobileError('Page size must be between 1 and 100.');
  return n;
}
export function contribution(type: string, status: string, amount: number): number {
  return status === 'paid' ? (type === 'income' ? amount : -amount) : 0;
}
