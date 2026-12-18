import type { Metadata } from 'next';
import BillDetailsPage from './BillDetailsPage';

export const metadata: Metadata = {
  title: 'Bill Details - Bachat',
  description: 'View bill history, subscription details, and manage payments.',
};

export default function Page() {
  return <BillDetailsPage />;
}
