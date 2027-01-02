import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Hind_Siliguri, Noto_Serif_Bengali } from 'next/font/google';
import './globals.css';

const notoSerifBengali = Noto_Serif_Bengali({
  subsets: ['bengali', 'latin'],
  weight: ['500', '600', '700'],
  variable: '--font-bn-display',
  display: 'swap',
});

const hindSiliguri = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-bn',
  display: 'swap',
});

const cormorantGaramond = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://brgm.vercel.app';
const SITE_TITLE =
  'বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনী | BEGOM ROKEYA GIRLS MADRASAH REUNION (দাখিল ২০০৭–২০২৭)';
const SITE_DESCRIPTION =
  'বেগম রোকেয়া গার্লস মাদ্রাসার দাখিল ২০০৭ থেকে ২০২৭ পর্যন্ত ২১টি ব্যাচের প্রাক্তন ও বর্তমান শিক্ষার্থীদের অফিসিয়াল পুনর্মিলনী পোর্টাল। নিবন্ধন সম্পন্ন করে ডিজিটাল পাস সংগ্রহ করুন এবং তারিখ, চাঁদা ও পিকনিক স্পট নির্ধারণে ভোট দিন।';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: '%s | বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনী',
  },
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: '/',
  },
  keywords: [
    'বেগম রোকেয়া গার্লস মাদ্রাসা',
    'বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনী',
    'দাখিল ২০০৭-২০২৭',
    'Begom Rokeya Girls Madrasah',
    'BRGM Reunion',
    'Dakhil 2007',
    'Dakhil 2027',
    'Alumnae Reunion Bangladesh',
  ],
  openGraph: {
    type: 'website',
    locale: 'bn_BD',
    url: SITE_URL,
    siteName: 'বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনী',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: '/images/brgm-logo.png', width: 512, height: 512, alt: 'বেগম রোকেয়া গার্লস মাদ্রাসা লোগো' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ['/images/brgm-logo.png'],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: '#0F3D34',
  width: 'device-width',
  initialScale: 1,
};

const EVENT_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Event',
  name: 'BEGOM ROKEYA GIRLS MADRASAH REUNION | বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনী (দাখিল ২০০৭–২০২৭)',
  description:
    'বেগম রোকেয়া গার্লস মাদ্রাসার দাখিল ২০০৭ থেকে ২০২৭ পর্যন্ত ২১টি ব্যাচের প্রাক্তন ও বর্তমান শিক্ষার্থীদের মিলনমেলা।',
  eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
  eventStatus: 'https://schema.org/EventScheduled',
  startDate: '2027-01-15',
  location: {
    '@type': 'Place',
    name: 'বেগম রোকেয়া গার্লস মাদ্রাসা প্রাঙ্গণ ও সবার ভোটে নির্বাচিত স্থান',
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'BD',
    },
  },
  organizer: {
    '@type': 'Organization',
    name: 'বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনী আয়োজক কমিটি',
    url: SITE_URL,
  },
  url: SITE_URL,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="bn"
      className={`${notoSerifBengali.variable} ${hindSiliguri.variable} ${cormorantGaramond.variable}`}
    >
      <body className="min-h-dvh bg-ivory text-ink font-sans antialiased">
        <a href="#main-content" className="skip-link">
          মূল অংশে যান
        </a>
        {children}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(EVENT_JSON_LD) }}
        />
      </body>
    </html>
  );
}
