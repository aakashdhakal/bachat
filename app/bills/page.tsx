import type { Metadata } from 'next';
import BillsPage from './BillsPage';

export const metadata: Metadata = {
  title: 'Bills & Utilities - Bachat',
  description: 'Manage utility bills, internet subscriptions, and automated trackers.',
};

export default function Page() {
  return <BillsPage />;
}
