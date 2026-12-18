import type { Metadata } from 'next';
import SignupPage from './SignupPage';

export const metadata: Metadata = {
  title: 'Sign Up - Bachat',
  description: 'Create your Bachat account to start managing your finances.',
};

export default function Page() {
  return <SignupPage />;
}
