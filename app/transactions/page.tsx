import type { Metadata } from 'next';
import TransactionsPage from './TransactionsPage';

export const metadata: Metadata = {
  title: 'Transactions - Bachat',
  description: 'Filter, search, and export recorded incomes, expenses, and transfers.',
};

export default function Page() {
  return <TransactionsPage />;
}
