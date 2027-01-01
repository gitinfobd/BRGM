import type { Metadata } from 'next';
import { AdminConsole } from '@/components/AdminDashboard';

export const metadata: Metadata = {
  title: {
    absolute: 'অ্যাডমিন প্যানেল | BRGM পুনর্মিলনী',
  },
  description: 'বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনী — সংরক্ষিত কমিটি অ্যাডমিন ডেস্ক।',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminPage() {
  return <AdminConsole />;
}
