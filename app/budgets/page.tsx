import type { Metadata } from 'next';
import BudgetsPage from './BudgetsPage';

export const metadata: Metadata = {
  title: 'Reports & Budgets - Bachat',
  description: 'Manage category budget limits, monitor alert thresholds, and track financial savings goals.',
};

export default function Page() {
  return <BudgetsPage />;
}
