import type { Metadata } from 'next';
import LoginPage from './LoginPage';

export const metadata: Metadata = {
  title: 'Sign In - Bachat',
  description: 'Sign in to access your Bachat budget and accounts.',
};

export default function Page() {
  return <LoginPage />;
}
