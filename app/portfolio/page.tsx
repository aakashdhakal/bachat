import type { Metadata } from 'next';
import PortfolioPage from './PortfolioPage';

export const metadata: Metadata = {
  title: 'Share Portfolio - Bachat',
  description: 'Live stock portfolio synced directly from MeroShare (CDSC).',
};

export default function Page() {
  return <PortfolioPage />;
}
