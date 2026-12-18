import type { Metadata } from 'next';
import SettingsPage from './SettingsPage';

export const metadata: Metadata = {
  title: 'Settings - Bachat',
  description: 'Manage your profile, appearance preferences, and system currency.',
};

export default function Page() {
  return <SettingsPage />;
}
