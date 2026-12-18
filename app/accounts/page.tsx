import type { Metadata } from 'next';
import AccountsPage from './AccountsPage';

export const metadata: Metadata = {
  title: 'Bank & Wallets - Bachat',
  description: 'Manage connected bank accounts, digital wallets, and perform transfers.',
};

export default function Page() {
  return <AccountsPage />;
}
