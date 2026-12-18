import { Bill } from '@/lib/types/budget';

/**
 * Generates a clean URL slug or identifier for a bill.
 * E.g., 'bill-nea' -> 'nea', 'bill-worldlink' -> 'worldlink', custom names -> 'netflix', 'water-supply', or numeric timestamp.
 */
export function getBillSlug(bill: Bill): string {
  if (bill.type === 'nea') return 'nea';
  if (bill.type === 'worldlink') return 'worldlink';

  if (bill.name) {
    const slug = bill.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (slug) return slug;
  }

  return bill.id.replace(/^bill-/, '');
}

/**
 * Gets the route URL for a bill's detail page.
 */
export function getBillUrl(bill: Bill): string {
  return `/bills/${getBillSlug(bill)}`;
}

/**
 * Finds a bill by ID, stripped ID, or slug.
 */
export function findBillByIdOrSlug(bills: Bill[], idOrSlug: string): Bill | undefined {
  if (!idOrSlug) return undefined;
  const target = decodeURIComponent(idOrSlug).toLowerCase();

  return bills.find((b) => {
    if (b.id === idOrSlug || b.id.toLowerCase() === target) return true;
    if (b.id.replace(/^bill-/, '').toLowerCase() === target) return true;
    if (getBillSlug(b) === target) return true;
    if (b.type === target) return true;
    if (b.name.toLowerCase() === target) return true;
    return false;
  });
}
