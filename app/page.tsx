import type { Metadata } from 'next';
import HomePage from './HomePage';

export const metadata: Metadata = {
  title: 'Dashboard - Bachat',
  description: 'Your financial overview, live balances, and spending breakdown.',
};

export default function Page() {
  return <HomePage />;
}
