'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, completeRedirectSignIn, signOutCurrentUser } from '@/lib/firebase';
import {
  exportRegistrationsCsv,
  formatFirebaseError,
  seedStarterOptions,
  subscribeAllRegistrationsAdmin,
  subscribePollOptions,
  subscribeReunionSettings,
  toggleOptionStatus,
  updateReunionSettings,
  type FirebaseErrorInfo,
} from '@/lib/firestore';
import {
  BATCH_YEARS,
  CULTURAL_INTERESTS,
  DEFAULT_REUNION_SETTINGS,
  POLL_CATEGORIES,
  TSHIRT_SIZES,
  formatBdt,
  formatEventDate,
  formatTimestamp,
  isAuthorizedAdminEmail,
  isValidEmail,
  toBengaliDigits,
  type PollCategory,
  type PollOption,
  type ReunionSettings,
  type StudentRegistration,
} from '@/types/reunion';
import { AdminAuthGate } from '@/components/AdminAuthGate';
import {
  AlertIcon,
  CalendarIcon,
  CheckIcon,
  CloseIcon,
  CoinIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  SearchIcon,
  ShieldIcon,
  SignOutIcon,
  SparkIcon,
  UsersIcon,
} from '@/components/Icons';

type AdminTab = 'registrations' | 'polls' | 'setup';

interface SetupStep {
  id: string;
  title: string;
  detail: string;
  copyText: string;
}

const FIREBASE_PROJECT_ID = 'brgm2007';
const FIREBASE_CONSOLE_URL = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/overview`;

const CATEGORY_META: Record<PollCategory, { label: string; icon: 'date' | 'fee' | 'spot' }> = {
  date: { label: 'পুনর্মিলনীর তারিখ প্রস্তাবনা', icon: 'date' },
  fee: { label: 'রেজিস্ট্রেশন ফি প্রস্তাবনা', icon: 'fee' },
  spot: { label: 'পিকনিক স্পট / ভেন্যু প্রস্তাবনা', icon: 'spot' },
};

const SETUP_STEPS: readonly SetupStep[] = [
  {
    id: 'firestore',
    title: '১. Cloud Firestore চালু করুন',
    detail:
      'Firebase Console (brgm2007) → Build → Firestore Database → Create database (Production mode) সিলেক্ট করে ডাটাবেস তৈরি করুন।',
    copyText: 'Firebase Console (brgm2007) → Build → Firestore Database → Create database (Production mode)',
  },
  {
    id: 'auth',
    title: '২. Google Sign-In চালু করুন',
    detail:
      'Build → Authentication → Sign-in method থেকে শুধুমাত্র Google সাইন-ইন চালু করুন (ছাত্রী ও অ্যাডমিন উভয়ের জন্যই একই স্মার্ট লগইন; Anonymous Auth আর প্রয়োজন নেই)।',
    copyText:
      'Firebase Console (brgm2007) → Authentication → Sign-in method → Enable Google',
  },
  {
    id: 'domains',
    title: '৩. অনুমোদিত ডোমেইন যুক্ত করুন',
    detail:
      'Authentication → Settings → Authorized domains-এ গিয়ে brgm.vercel.app এবং প্রয়োজনে আপনার লোকাল বা প্রিভিউ ডোমেইন যুক্ত করুন।',
    copyText: 'brgm.vercel.app',
  },
  {
    id: 'rules',
    title: '৪. সর্বশেষ firestore.rules পাবলিশ করুন',
    detail:
      'প্রজেক্টের সর্বশেষ firestore.rules ফাইলটি Firestore Database → Rules-এ পেস্ট করে পাবলিশ করুন। এতে directory, poll_options, poll_votes ও reunion_config সবার জন্য স্বচ্ছভাবে পাঠযোগ্য থাকবে, কিন্তু ছাত্রীদের মোবাইল/ইমেইল ও registrations/{uid} শুধু নিজ ছাত্রী ও অনুমোদিত অ্যাডমিনের কাছেই সুরক্ষিত থাকবে।',
    copyText: 'firebase deploy --only firestore:rules --project brgm2007',
  },
];

function sanitizeTelHref(phone: string): string | null {
  const cleaned = phone.trim().replace(/[^\d+]/g, '');
  if (cleaned.length < 7) {
    return null;
  }
  const normalized = cleaned.startsWith('+')
    ? `+${cleaned.slice(1).replace(/\+/g, '')}`
    : cleaned.replace(/\+/g, '');
  return normalized.length >= 7 ? `tel:${normalized}` : null;
}

function formatOptionSummaryValue(option: PollOption): string {
  if (option.category === 'date') {
    return option.eventDate ? formatEventDate(option.eventDate, option.title) : option.title;
  }
  if (option.category === 'fee') {
    if (option.feeAmount !== null) {
      return `${formatBdt(option.feeAmount)} — ${option.title}`;
    }
    return option.title;
  }
  return option.location ? `${option.title} (${option.location})` : option.title;
}

function CategoryGlyph({ kind }: { kind: 'date' | 'fee' | 'spot' }) {
  if (kind === 'date') {
    return <CalendarIcon size={16} className="text-brass-ink shrink-0" />;
  }
  if (kind === 'fee') {
    return <CoinIcon size={16} className="text-brass-ink shrink-0" />;
  }
  return <MapPinIcon size={16} className="text-brass-ink shrink-0" />;
}

export interface AdminDashboardProps {
  adminUser: User;
  registrations: StudentRegistration[];
  pollOptions: PollOption[];
  settings: ReunionSettings;
  registrationsError: FirebaseErrorInfo | null;
  pollOptionsError: FirebaseErrorInfo | null;
  settingsError: FirebaseErrorInfo | null;
  dataLoading: boolean;
  onSignOut: () => Promise<void>;
}

export function AdminDashboard({
  adminUser,
  registrations,
  pollOptions,
  settings,
  registrationsError,
  pollOptionsError,
  settingsError,
  dataLoading,
  onSignOut,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('registrations');
  const [signOutBusy, setSignOutBusy] = useState(false);

  // Tab 1: Registrations filtering & export
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBatch, setSelectedBatch] = useState<string>('all');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Tab 2: Official Decision draft state (null = mirroring live settings)
  const settingsSignature = `${settings.votingOpen}|${settings.officialDate}|${settings.officialEventDateIso}|${settings.officialFee}|${settings.officialSpot}|${settings.announcement}`;
  const [draft, setDraft] = useState<{
    votingOpen: boolean;
    officialDate: string;
    officialEventDateIso: string;
    officialFee: string;
    officialSpot: string;
    announcement: string;
    baseSignature: string;
  } | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const draftVotingOpen = draft ? draft.votingOpen : settings.votingOpen;
  const draftDate = draft ? draft.officialDate : settings.officialDate;
  const draftEventDateIso = draft ? draft.officialEventDateIso : settings.officialEventDateIso;
  const draftFee = draft ? draft.officialFee : settings.officialFee;
  const draftSpot = draft ? draft.officialSpot : settings.officialSpot;
  const draftAnnouncement = draft ? draft.announcement : settings.announcement;
  const remoteUpdatedWhileDirty = draft !== null && draft.baseSignature !== settingsSignature;

  // Tab 2: Poll moderation & seed actions
  const [seedBusy, setSeedBusy] = useState(false);
  const [seedFeedback, setSeedFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [toggleBusyId, setToggleBusyId] = useState<string | null>(null);
  const [moderationError, setModerationError] = useState<string | null>(null);

  // Tab 3: Clipboard feedback
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);

  const batchCounts = useMemo(() => {
    const map = new Map<number, number>();
    for (const year of BATCH_YEARS) {
      map.set(year, 0);
    }
    for (const row of registrations) {
      map.set(row.batch, (map.get(row.batch) ?? 0) + 1);
    }
    return map;
  }, [registrations]);

  const activeBatchCount = useMemo(() => {
    let count = 0;
    batchCounts.forEach((value) => {
      if (value > 0) {
        count += 1;
      }
    });
    return count;
  }, [batchCounts]);

  const maxBatchCount = useMemo(() => {
    let max = 0;
    batchCounts.forEach((value) => {
      if (value > max) {
        max = value;
      }
    });
    return max;
  }, [batchCounts]);

  const filteredRegistrations = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    return registrations.filter((row) => {
      if (selectedBatch !== 'all' && String(row.batch) !== selectedBatch) {
        return false;
      }
      if (needle.length === 0) {
        return true;
      }
      return (
        row.fullName.toLowerCase().includes(needle) ||
        row.nickName.toLowerCase().includes(needle) ||
        String(row.batch).includes(needle) ||
        toBengaliDigits(row.batch).includes(needle) ||
        row.phone.toLowerCase().includes(needle) ||
        row.email.toLowerCase().includes(needle) ||
        row.presentAddress.toLowerCase().includes(needle) ||
        row.registrationCode.toLowerCase().includes(needle) ||
        row.occupation.toLowerCase().includes(needle) ||
        row.tshirtSize.toLowerCase().includes(needle) ||
        row.culturalInterest.toLowerCase().includes(needle) ||
        row.memoryNote.toLowerCase().includes(needle)
      );
    });
  }, [registrations, searchTerm, selectedBatch]);

  const tshirtTallies = useMemo(() => {
    const counts = new Map<string, number>();
    for (const size of TSHIRT_SIZES) {
      counts.set(size, 0);
    }
    let unspecified = 0;
    for (const row of registrations) {
      const size = row.tshirtSize.trim();
      if (size.length === 0) {
        unspecified += 1;
      } else {
        counts.set(size, (counts.get(size) ?? 0) + 1);
      }
    }
    const items: Array<{ label: string; count: number }> = TSHIRT_SIZES.map((label) => ({
      label,
      count: counts.get(label) ?? 0,
    }));
    counts.forEach((count, label) => {
      if (!(TSHIRT_SIZES as readonly string[]).includes(label)) {
        items.push({ label, count });
      }
    });
    items.push({ label: 'অনির্ধারিত', count: unspecified });
    const max = items.reduce((acc, item) => (item.count > acc ? item.count : acc), 0);
    return { items, max };
  }, [registrations]);

  const culturalTallies = useMemo(() => {
    const counts = new Map<string, number>();
    for (const interest of CULTURAL_INTERESTS) {
      counts.set(interest, 0);
    }
    let unspecified = 0;
    for (const row of registrations) {
      const interest = row.culturalInterest.trim();
      if (interest.length === 0) {
        unspecified += 1;
      } else {
        counts.set(interest, (counts.get(interest) ?? 0) + 1);
      }
    }
    const items: Array<{ label: string; count: number }> = CULTURAL_INTERESTS.map((label) => ({
      label,
      count: counts.get(label) ?? 0,
    }));
    counts.forEach((count, label) => {
      if (!(CULTURAL_INTERESTS as readonly string[]).includes(label)) {
        items.push({ label, count });
      }
    });
    items.push({ label: 'অনির্ধারিত', count: unspecified });
    return items;
  }, [registrations]);

  const groupedOptions = useMemo(() => {
    const groups: Record<PollCategory, PollOption[]> = {
      date: [],
      fee: [],
      spot: [],
    };
    for (const opt of pollOptions) {
      groups[opt.category].push(opt);
    }
    for (const category of POLL_CATEGORIES) {
      groups[category].sort((a, b) => {
        if (a.status !== b.status) {
          return a.status === 'active' ? -1 : 1;
        }
        return b.voteCount - a.voteCount;
      });
    }
    return groups;
  }, [pollOptions]);

  const leadingActiveByCategory = useMemo(() => {
    const pick = (category: PollCategory): PollOption | null => {
      const actives = groupedOptions[category].filter((opt) => opt.status === 'active');
      return actives.length > 0 ? actives[0] : null;
    };
    return {
      date: pick('date'),
      fee: pick('fee'),
      spot: pick('spot'),
    };
  }, [groupedOptions]);

  const activeOptionsCount = useMemo(
    () => pollOptions.filter((opt) => opt.status === 'active').length,
    [pollOptions],
  );
  const hiddenOptionsCount = pollOptions.length - activeOptionsCount;
  const totalVotesCast = useMemo(
    () =>
      pollOptions
        .filter((opt) => opt.status === 'active')
        .reduce((sum, opt) => sum + opt.voteCount, 0),
    [pollOptions],
  );
  const decidedCount =
    (settings.officialDate.trim() ? 1 : 0) +
    (settings.officialFee.trim() ? 1 : 0) +
    (settings.officialSpot.trim() ? 1 : 0);

  const hasSetupError = Boolean(registrationsError || pollOptionsError || settingsError);
  const verifiedEmail = adminUser.email ?? '';

  function handleResetFilters() {
    setSearchTerm('');
    setSelectedBatch('all');
  }

  function handleExportCsv() {
    if (filteredRegistrations.length === 0) {
      return;
    }
    exportRegistrationsCsv(filteredRegistrations);
    setExportNotice(
      `মোট ${toBengaliDigits(filteredRegistrations.length)}টি রেকর্ড UTF-8 CSV ফাইল হিসেবে ডাউনলোড হয়েছে।`,
    );
    window.setTimeout(() => {
      setExportNotice(null);
    }, 4500);
  }

  function updateDraft(
    patch: Partial<{
      votingOpen: boolean;
      officialDate: string;
      officialEventDateIso: string;
      officialFee: string;
      officialSpot: string;
      announcement: string;
    }>,
  ) {
    setDraft((prev) => ({
      votingOpen: prev ? prev.votingOpen : settings.votingOpen,
      officialDate: prev ? prev.officialDate : settings.officialDate,
      officialEventDateIso: prev
        ? prev.officialEventDateIso
        : settings.officialEventDateIso,
      officialFee: prev ? prev.officialFee : settings.officialFee,
      officialSpot: prev ? prev.officialSpot : settings.officialSpot,
      announcement: prev ? prev.announcement : settings.announcement,
      baseSignature: prev ? prev.baseSignature : settingsSignature,
      ...patch,
    }));
    setSaveFeedback(null);
  }

  function handleReloadDraftFromLive() {
    setDraft(null);
    setSaveFeedback(null);
  }

  async function handleSaveSettings(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaveBusy(true);
    setSaveFeedback(null);
    try {
      await updateReunionSettings(
        {
          votingOpen: draftVotingOpen,
          officialDate: draftDate.trim(),
          officialEventDateIso: draftEventDateIso.trim(),
          officialFee: draftFee.trim(),
          officialSpot: draftSpot.trim(),
          announcement: draftAnnouncement.trim().slice(0, 400),
        },
        verifiedEmail,
      );
      setDraft(null);
      setSaveFeedback({
        ok: true,
        text: 'তথ্য সংরক্ষণ করে হোমপেজে লাইভ প্রকাশ করা হয়েছে।',
      });
    } catch (err: unknown) {
      const info = formatFirebaseError(err);
      setSaveFeedback({ ok: false, text: info.message });
    } finally {
      setSaveBusy(false);
    }
  }

  async function handleSeedStarterOptions() {
    setSeedBusy(true);
    setSeedFeedback(null);
    try {
      const result = await seedStarterOptions(adminUser.uid, 'পুনর্মিলনী কমিটি');
      setSeedFeedback({
        ok: true,
        text:
          result.added > 0
            ? `${toBengaliDigits(result.added)}টি প্রাথমিক অপশন যুক্ত হয়েছে (${toBengaliDigits(result.skipped)}টি আগেই ছিল)।`
            : `সব ${toBengaliDigits(result.skipped)}টি প্রাথমিক অপশন ইতিমধ্যেই তালিকায় রয়েছে — নতুন কিছু যোগ হয়নি।`,
      });
    } catch (err: unknown) {
      const info = formatFirebaseError(err);
      setSeedFeedback({ ok: false, text: info.message });
    } finally {
      setSeedBusy(false);
    }
  }

  async function handleToggleOption(option: PollOption) {
    const nextStatus = option.status === 'active' ? 'hidden' : 'active';
    setToggleBusyId(option.id);
    setModerationError(null);
    try {
      await toggleOptionStatus(option.id, nextStatus);
    } catch (err: unknown) {
      const info = formatFirebaseError(err);
      setModerationError(`"${option.title}" আপডেট করা যায়নি: ${info.message}`);
    } finally {
      setToggleBusyId(null);
    }
  }

  async function handleCopyText(id: string, text: string) {
    setCopyError(null);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedId(id);
        window.setTimeout(() => {
          setCopiedId((current) => (current === id ? null : current));
        }, 2500);
      } else {
        setCopyError('এই ব্রাউজারে স্বয়ংক্রিয় কপি চালু নেই। অনুগ্রহ করে লেখাটি সিলেক্ট করে কপি করুন।');
      }
    } catch {
      setCopyError('কপি করা যায়নি। অনুগ্রহ করে লেখাটি হাতে সিলেক্ট করে কপি করুন।');
    }
  }

  async function handleSignOutClick() {
    setSignOutBusy(true);
    try {
      await onSignOut();
    } finally {
      setSignOutBusy(false);
    }
  }

  const allChecklistText = SETUP_STEPS.map((step) => `${step.title}\n${step.detail}`).join('\n\n');

  return (
    <div className="min-h-[100dvh] bg-ivory text-ink">
      {/* Top command desk header */}
      <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-paper p-1 ring-1 ring-brass/60 shadow-paper">
              <Image
                src="/images/brgm-logo.png"
                alt="বেগম রোকেয়া গার্লস মাদ্রাসা লোগো"
                width={38}
                height={38}
                priority
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-bn-display text-lg sm:text-xl font-bold tracking-tight text-emerald-deep leading-tight">
                  অ্যাডমিন কমান্ড ডেস্ক
                </h1>
                {verifiedEmail ? (
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-line bg-emerald-soft px-2.5 py-0.5 text-[11px] font-medium text-emerald">
                    <ShieldIcon size={12} />
                    <span>{verifiedEmail}</span>
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-xs text-muted truncate">
                বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনী · দাখিল ২০০৭–২০২৭
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-ivory px-3 py-2 text-xs font-semibold text-emerald-deep transition-colors hover:border-brass hover:bg-brass-soft"
            >
              <ExternalLinkIcon size={14} />
              <span>মূল সাইট দেখুন</span>
            </Link>
            <button
              type="button"
              onClick={() => void handleSignOutClick()}
              disabled={signOutBusy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald px-3 py-2 text-xs font-semibold text-paper transition-colors hover:bg-emerald-deep disabled:cursor-not-allowed disabled:opacity-60"
            >
              <SignOutIcon size={14} />
              <span>{signOutBusy ? 'বের হচ্ছে...' : 'সাইন আউট'}</span>
            </button>
          </div>
        </div>
        {verifiedEmail ? (
          <div className="sm:hidden border-t border-line/70 bg-linen/60 px-4 py-1.5">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-emerald truncate">
              <ShieldIcon size={12} className="shrink-0" />
              <span className="truncate">{verifiedEmail} · যাচাইকৃত অ্যাডমিন</span>
            </p>
          </div>
        ) : null}
      </header>

      <main id="main-content" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Compact archival ledger summary row */}
        <section
          aria-label="পুনর্মিলনীর লাইভ পরিসংখ্যান"
          className="grid grid-cols-2 lg:grid-cols-4 overflow-hidden rounded-2xl border border-line bg-paper shadow-paper"
        >
          <div className="border-b border-r border-line p-4 sm:p-5 lg:border-b-0">
            <p className="text-xs font-semibold text-muted">মোট নিবন্ধিত ছাত্রী</p>
            <p className="mt-1.5 font-bn-display text-3xl sm:text-4xl font-bold text-emerald-deep tabular-nums leading-none">
              {dataLoading ? '—' : toBengaliDigits(registrations.length)}
            </p>
            <p className="mt-1.5 text-xs text-muted">সংরক্ষিত যোগাযোগ তালিকা</p>
          </div>

          <div className="border-b border-line p-4 sm:p-5 lg:border-b-0 lg:border-r">
            <p className="text-xs font-semibold text-muted">সক্রিয় ব্যাচ</p>
            <p className="mt-1.5 font-bn-display text-3xl sm:text-4xl font-bold text-emerald-deep tabular-nums leading-none">
              {dataLoading ? '—' : `${toBengaliDigits(activeBatchCount)} / ২১`}
            </p>
            <p className="mt-1.5 text-xs text-muted">দাখিল ২০০৭–২০২৭</p>
          </div>

          <div className="border-r border-line p-4 sm:p-5">
            <p className="text-xs font-semibold text-muted">মোট প্রদত্ত ভোট</p>
            <p className="mt-1.5 font-bn-display text-3xl sm:text-4xl font-bold text-emerald-deep tabular-nums leading-none">
              {dataLoading ? '—' : toBengaliDigits(totalVotesCast)}
            </p>
            <p className="mt-1.5 text-xs text-muted tabular-nums">
              {toBengaliDigits(activeOptionsCount)}টি সক্রিয় অপশন
              {hiddenOptionsCount > 0 ? ` · ${toBengaliDigits(hiddenOptionsCount)}টি লুকানো` : ''}
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs font-semibold text-muted">ভোটিং অবস্থা</p>
            <div className="mt-2 flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  settings.votingOpen
                    ? 'bg-emerald-soft text-emerald border border-[#C6DDD4]'
                    : 'bg-brass-soft text-brass-ink border border-[#E5D3B3]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    settings.votingOpen ? 'bg-success' : 'bg-brass'
                  }`}
                />
                {settings.votingOpen ? 'চালু' : 'বন্ধ'}
              </span>
            </div>
            <p className="mt-2 text-xs text-muted tabular-nums">
              চূড়ান্ত সিদ্ধান্ত: {toBengaliDigits(decidedCount)} / ৩
            </p>
          </div>
        </section>

        {/* Tab bar */}
        <div className="overflow-x-auto scroll-rail border-b border-line">
          <div
            role="tablist"
            aria-label="অ্যাডমিন বিভাগ"
            className="flex min-w-max items-end gap-1 sm:gap-2"
          >
            {(
              [
                {
                  id: 'registrations',
                  label: 'নিবন্ধিত তালিকা',
                  badge: toBengaliDigits(registrations.length),
                  hasAlert: Boolean(registrationsError),
                },
                {
                  id: 'polls',
                  label: 'ভোট ও চূড়ান্ত সিদ্ধান্ত',
                  badge: toBengaliDigits(pollOptions.length),
                  hasAlert: Boolean(pollOptionsError || settingsError),
                },
                {
                  id: 'setup',
                  label: 'সিস্টেম স্ট্যাটাস',
                  badge: hasSetupError ? 'সতর্কতা' : 'সক্রিয়',
                  hasAlert: hasSetupError,
                },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`admin-tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  aria-controls={`admin-panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative inline-flex items-center gap-2 whitespace-nowrap px-4 py-3 text-sm font-semibold transition-colors border-b-2 -mb-px ${
                    selected
                      ? 'border-emerald text-emerald-deep bg-paper/70 rounded-t-xl'
                      : 'border-transparent text-muted hover:text-emerald-deep hover:bg-linen/50 rounded-t-xl'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                      tab.hasAlert
                        ? 'bg-[#FDF4F3] text-danger border border-[#E5C9C5]'
                        : selected
                          ? 'bg-emerald-soft text-emerald'
                          : 'bg-linen text-muted'
                    }`}
                  >
                    {tab.badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: নিবন্ধিত তালিকা */}
        {activeTab === 'registrations' ? (
          <section
            id="admin-panel-registrations"
            role="tabpanel"
            aria-labelledby="admin-tab-registrations"
            className="space-y-6"
          >
            {registrationsError ? (
              <div
                role="alert"
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#E5C9C5] bg-[#FDF4F3] p-4 text-sm text-danger"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertIcon size={18} className="mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold">
                      নিবন্ধিত তালিকা লোড করা যায়নি ({registrationsError.code})
                    </p>
                    <p className="mt-0.5 text-xs text-ink/80">{registrationsError.message}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('setup')}
                  className="rounded-lg border border-[#E5C9C5] bg-paper px-3 py-1.5 text-xs font-semibold text-danger hover:bg-linen"
                >
                  সিস্টেম স্ট্যাটাস দেখুন
                </button>
              </div>
            ) : null}

            {/* Souvenir Size & Cultural Interest Tallies */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-line bg-paper p-4 sm:p-5 shadow-paper space-y-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <h2 className="font-bn-display text-lg font-bold text-emerald-deep">
                      সৌজন্যমূলক উপহার (টি-শার্ট সাইজ) হিসাব
                    </h2>
                    <p className="text-xs text-muted">
                      ভেন্ডর অর্ডারের জন্য নিবন্ধন থেকে স্বয়ংক্রিয় মোট হিসাব
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-brass-ink tabular-nums">
                    মোট {toBengaliDigits(registrations.length)} জন
                  </span>
                </div>
                <div className="space-y-2">
                  {tshirtTallies.items.map((item) => {
                    const pct =
                      tshirtTallies.max > 0 && item.count > 0
                        ? Math.max(6, Math.round((item.count / tshirtTallies.max) * 100))
                        : 0;
                    return (
                      <div key={item.label} className="flex items-center gap-3 text-xs">
                        <span className="w-24 shrink-0 font-semibold text-ink truncate">
                          {item.label}
                        </span>
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-linen">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              item.label === 'অনির্ধারিত' || item.label === 'প্রয়োজন নেই'
                                ? 'bg-brass/70'
                                : 'bg-emerald'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-10 shrink-0 text-right font-semibold text-emerald-deep tabular-nums">
                          {toBengaliDigits(item.count)} জন
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-paper p-4 sm:p-5 shadow-paper space-y-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <h2 className="font-bn-display text-lg font-bold text-emerald-deep">
                      সাংস্কৃতিক পর্বে আগ্রহী তালিকা
                    </h2>
                    <p className="text-xs text-muted">
                      অনুষ্ঠান সূচি সাজানোর জন্য বিভাগভিত্তিক অংশগ্রহণের আগ্রহ
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {culturalTallies.map((item) => (
                    <div
                      key={item.label}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                        item.count > 0 && item.label !== 'অনির্ধারিত'
                          ? 'border-[#C6DDD4] bg-emerald-soft/70 text-emerald-deep'
                          : 'border-line bg-ivory text-muted'
                      }`}
                    >
                      <span className="font-medium">{item.label}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                          item.count > 0 && item.label !== 'অনির্ধারিত'
                            ? 'bg-emerald text-paper'
                            : 'bg-linen text-muted'
                        }`}
                      >
                        {toBengaliDigits(item.count)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Toolbar */}
            <div className="rounded-2xl border border-line bg-paper p-4 sm:p-5 shadow-paper space-y-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="relative flex-1 min-w-0">
                    <label htmlFor="admin-search-input" className="sr-only">
                      নিবন্ধিত ছাত্রী খুঁজুন
                    </label>
                    <SearchIcon
                      size={16}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                      id="admin-search-input"
                      type="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="নাম, ডাকনাম, ব্যাচ, মোবাইল, ইমেইল, সাইজ, আগ্রহ, ঠিকানা বা কোড খুঁজুন..."
                      className="w-full rounded-xl border border-line bg-ivory py-2.5 pl-9 pr-9 text-sm text-ink placeholder:text-muted/75 focus:border-brass focus:bg-paper focus:outline-none"
                    />
                    {searchTerm.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setSearchTerm('')}
                        aria-label="খোঁজ মুছে ফেলুন"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-emerald"
                      >
                        <CloseIcon size={14} />
                      </button>
                    ) : null}
                  </div>

                  <div className="shrink-0 sm:w-56">
                    <label htmlFor="admin-batch-filter" className="sr-only">
                      ব্যাচ অনুযায়ী ফিল্টার
                    </label>
                    <select
                      id="admin-batch-filter"
                      value={selectedBatch}
                      onChange={(e) => setSelectedBatch(e.target.value)}
                      className="w-full rounded-xl border border-line bg-ivory px-3 py-2.5 text-sm text-ink focus:border-brass focus:bg-paper focus:outline-none"
                    >
                      <option value="all">সকল ব্যাচ (২০০৭–২০২৭)</option>
                      {BATCH_YEARS.map((year) => {
                        const count = batchCounts.get(year) ?? 0;
                        return (
                          <option key={year} value={String(year)}>
                            ব্যাচ {year} ({toBengaliDigits(year)})
                            {count > 0 ? ` — ${toBengaliDigits(count)} জন` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={filteredRegistrations.length === 0}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald px-4 py-2.5 text-xs font-semibold text-paper transition-colors hover:bg-emerald-deep disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <DownloadIcon size={15} />
                    <span>CSV ডাউনলোড (UTF-8)</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3 text-xs text-muted">
                <p className="tabular-nums">
                  মোট <strong className="text-ink">{toBengaliDigits(registrations.length)}</strong> জন
                  নিবন্ধিত ছাত্রীর মধ্যে{' '}
                  <strong className="text-ink">{toBengaliDigits(filteredRegistrations.length)}</strong> জন
                  দেখানো হচ্ছে
                  {selectedBatch !== 'all'
                    ? ` · ব্যাচ ${toBengaliDigits(selectedBatch)}`
                    : ''}
                </p>
                {exportNotice ? (
                  <p className="inline-flex items-center gap-1.5 font-medium text-success">
                    <CheckIcon size={14} />
                    <span>{exportNotice}</span>
                  </p>
                ) : (
                  <p className="inline-flex items-center gap-1 text-[11px] text-brass-ink">
                    <LockIcon size={12} />
                    <span>গোপনীয় তালিকা · কোনো তথ্য মুছে ফেলার বাটন নেই</span>
                  </p>
                )}
              </div>

              {/* Table */}
              {dataLoading ? (
                <div className="py-16 text-center text-sm text-muted">
                  নিবন্ধিত ছাত্রীদের তথ্য লোড হচ্ছে...
                </div>
              ) : filteredRegistrations.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-ivory/70 px-6 py-12 text-center">
                  <UsersIcon size={28} className="mx-auto text-muted/70" />
                  <h2 className="mt-3 font-bn-display text-2xl font-bold text-emerald-deep">
                    {registrations.length === 0
                      ? 'এখনো কোনো নিবন্ধন জমা পড়েনি'
                      : 'খোঁজের সাথে মিল পাওয়া যায়নি'}
                  </h2>
                  <p className="mt-1.5 text-sm text-muted max-w-md mx-auto">
                    {registrations.length === 0
                      ? 'প্রাক্তন ছাত্রীরা মূল পোর্টালে নিবন্ধন সম্পন্ন করলেই তাঁদের পূর্ণাঙ্গ তথ্য এখানে সাথে সাথে যুক্ত হবে।'
                      : 'সার্চ লেখাটি পরিবর্তন করুন অথবা ব্যাচ ফিল্টার "সকল ব্যাচ"-এ ফিরিয়ে আনুন।'}
                  </p>
                  {registrations.length > 0 ? (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-4 py-2 text-xs font-semibold text-emerald-deep hover:border-brass hover:bg-brass-soft"
                    >
                      ফিল্টার মুছুন
                    </button>
                  ) : null}
                </div>
              ) : (
                <div className="overflow-x-auto scroll-rail rounded-xl border border-line">
                  <table className="w-full min-w-[1340px] border-collapse text-left text-sm">
                    <thead className="bg-linen/80 border-b border-line text-xs font-semibold text-muted">
                      <tr>
                        <th scope="col" className="px-3.5 py-3">রেজিস্ট্রেশন কোড</th>
                        <th scope="col" className="px-3.5 py-3">পূর্ণ নাম</th>
                        <th scope="col" className="px-3.5 py-3">ডাকনাম</th>
                        <th scope="col" className="px-3.5 py-3">ব্যাচ</th>
                        <th scope="col" className="px-3.5 py-3">মোবাইল</th>
                        <th scope="col" className="px-3.5 py-3">ইমেইল</th>
                        <th scope="col" className="px-3.5 py-3">বর্তমান ঠিকানা</th>
                        <th scope="col" className="px-3.5 py-3">পেশা / পড়াশোনা</th>
                        <th scope="col" className="px-3.5 py-3">সাইজ</th>
                        <th scope="col" className="px-3.5 py-3">সাংস্কৃতিক আগ্রহ</th>
                        <th scope="col" className="px-3.5 py-3">স্মৃতিকথা</th>
                        <th scope="col" className="px-3.5 py-3">তারিখ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/80 bg-paper">
                      {filteredRegistrations.map((row) => {
                        const telHref = sanitizeTelHref(row.phone);
                        const mailHref = isValidEmail(row.email) ? `mailto:${row.email.trim()}` : null;
                        return (
                          <tr key={row.uid} className="align-top transition-colors hover:bg-ivory/80">
                            <td className="px-3.5 py-3 whitespace-nowrap">
                              <span className="inline-block rounded-md border border-line bg-emerald-soft px-2 py-0.5 text-xs font-semibold text-emerald-deep tabular-nums">
                                {row.registrationCode || '—'}
                              </span>
                            </td>
                            <td className="px-3.5 py-3 min-w-[165px]">
                              <p className="font-semibold text-ink">{row.fullName || '—'}</p>
                              <span
                                className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  row.showNamePublicly
                                    ? 'bg-emerald-soft text-emerald'
                                    : 'bg-brass-soft text-brass-ink'
                                }`}
                              >
                                {row.showNamePublicly ? <EyeIcon size={10} /> : <EyeOffIcon size={10} />}
                                {row.showNamePublicly ? 'পাবলিক' : 'গোপন'}
                              </span>
                            </td>
                            <td className="px-3.5 py-3 whitespace-nowrap text-xs text-ink/90">
                              {row.nickName ? (
                                <span className="font-medium">{row.nickName}</span>
                              ) : (
                                <span className="text-muted">—</span>
                              )}
                            </td>
                            <td className="px-3.5 py-3 whitespace-nowrap font-semibold text-emerald-deep tabular-nums">
                              {toBengaliDigits(row.batch)}
                            </td>
                            <td className="px-3.5 py-3 whitespace-nowrap tabular-nums">
                              {telHref ? (
                                <a
                                  href={telHref}
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald hover:text-brass-ink hover:underline"
                                >
                                  <PhoneIcon size={13} className="shrink-0" />
                                  <span>{row.phone}</span>
                                </a>
                              ) : (
                                <span className="text-xs text-muted">{row.phone || '—'}</span>
                              )}
                            </td>
                            <td className="px-3.5 py-3 max-w-[210px]">
                              {mailHref ? (
                                <a
                                  href={mailHref}
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald hover:text-brass-ink hover:underline break-all"
                                >
                                  <MailIcon size={13} className="shrink-0" />
                                  <span>{row.email}</span>
                                </a>
                              ) : (
                                <span className="text-xs text-muted break-all">{row.email || '—'}</span>
                              )}
                            </td>
                            <td className="px-3.5 py-3 text-xs text-ink/90 max-w-[210px] whitespace-pre-wrap break-words">
                              {row.presentAddress || '—'}
                            </td>
                            <td className="px-3.5 py-3 text-xs text-ink/90 max-w-[160px] break-words">
                              {row.occupation || <span className="text-muted">—</span>}
                            </td>
                            <td className="px-3.5 py-3 whitespace-nowrap text-xs">
                              {row.tshirtSize ? (
                                <span className="inline-block rounded-md border border-line bg-linen px-2 py-0.5 font-semibold text-emerald-deep">
                                  {row.tshirtSize}
                                </span>
                              ) : (
                                <span className="text-muted">—</span>
                              )}
                            </td>
                            <td className="px-3.5 py-3 text-xs text-ink/90 max-w-[160px] break-words">
                              {row.culturalInterest ? (
                                <span className="inline-block rounded-full bg-brass-soft px-2 py-0.5 font-medium text-brass-ink">
                                  {row.culturalInterest}
                                </span>
                              ) : (
                                <span className="text-muted">—</span>
                              )}
                            </td>
                            <td className="px-3.5 py-3 text-xs text-muted max-w-[240px] whitespace-pre-wrap break-words">
                              {row.memoryNote || '—'}
                            </td>
                            <td className="px-3.5 py-3 whitespace-nowrap text-xs text-muted tabular-nums">
                              {formatTimestamp(row.createdAt, '—')}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Compact Batch Distribution (২০০৭–২০২৭) */}
            <div className="rounded-2xl border border-line bg-paper p-4 sm:p-6 shadow-paper">
              <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-bn-display text-xl font-bold text-emerald-deep">
                    ব্যাচভিত্তিক নিবন্ধন চিত্র (২০০৭–২০২৭)
                  </h2>
                  <p className="text-xs text-muted">
                    যেকোনো ব্যাচের বারে ক্লিক করে উপরের তালিকা ফিল্টার করুন।
                  </p>
                </div>
                {selectedBatch !== 'all' ? (
                  <button
                    type="button"
                    onClick={() => setSelectedBatch('all')}
                    className="text-xs font-semibold text-brass-ink hover:underline"
                  >
                    সকল ব্যাচ দেখুন
                  </button>
                ) : null}
              </div>

              <div className="overflow-x-auto scroll-rail pb-2">
                <div className="grid min-w-[640px] grid-cols-21 gap-1.5 items-end pt-4">
                  {BATCH_YEARS.map((year) => {
                    const count = batchCounts.get(year) ?? 0;
                    const heightPct =
                      maxBatchCount > 0 && count > 0
                        ? Math.max(12, Math.round((count / maxBatchCount) * 100))
                        : 0;
                    const isTop = maxBatchCount > 0 && count === maxBatchCount;
                    const isSelected = selectedBatch === String(year);
                    return (
                      <button
                        key={year}
                        type="button"
                        onClick={() =>
                          setSelectedBatch((prev) => (prev === String(year) ? 'all' : String(year)))
                        }
                        title={`দাখিল ${toBengaliDigits(year)}: ${toBengaliDigits(count)} জন নিবন্ধিত`}
                        aria-label={`ব্যাচ ${toBengaliDigits(year)} ফিল্টার, ${toBengaliDigits(count)} জন নিবন্ধিত`}
                        aria-pressed={isSelected}
                        className="group flex flex-col items-center gap-1.5 focus-visible:outline-none"
                      >
                        <span
                          className={`text-[10px] font-semibold tabular-nums leading-none ${
                            count > 0 ? 'text-emerald-deep' : 'text-muted/50'
                          }`}
                        >
                          {toBengaliDigits(count)}
                        </span>
                        <span
                          className={`relative flex h-24 w-full items-end overflow-hidden rounded-t-md border ${
                            isSelected
                              ? 'border-emerald bg-emerald-soft'
                              : 'border-line/70 bg-ivory group-hover:border-brass'
                          }`}
                        >
                          <span
                            className={`block w-full rounded-t-sm transition-all duration-300 ${
                              isTop ? 'bg-brass' : 'bg-emerald'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </span>
                        <span
                          className={`text-[10px] tabular-nums font-medium ${
                            isSelected ? 'text-emerald-deep font-bold' : 'text-muted'
                          }`}
                        >
                          {toBengaliDigits(String(year).slice(2))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {/* TAB 2: ভোট ও চূড়ান্ত সিদ্ধান্ত */}
        {activeTab === 'polls' ? (
          <section
            id="admin-panel-polls"
            role="tabpanel"
            aria-labelledby="admin-tab-polls"
            className="space-y-6"
          >
            {settingsError || pollOptionsError ? (
              <div
                role="alert"
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#E5C9C5] bg-[#FDF4F3] p-4 text-sm text-danger"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertIcon size={18} className="mt-0.5 shrink-0" />
                  <div className="space-y-1 text-xs">
                    {settingsError ? (
                      <p>
                        <strong>reunion_config ত্রুটি:</strong> {settingsError.message}
                      </p>
                    ) : null}
                    {pollOptionsError ? (
                      <p>
                        <strong>poll_options ত্রুটি:</strong> {pollOptionsError.message}
                      </p>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('setup')}
                  className="rounded-lg border border-[#E5C9C5] bg-paper px-3 py-1.5 text-xs font-semibold text-danger hover:bg-linen"
                >
                  সিস্টেম স্ট্যাটাস দেখুন
                </button>
              </div>
            ) : null}

            {/* Official Decision & Announcement Editor */}
            <form
              onSubmit={(e) => void handleSaveSettings(e)}
              className="rounded-2xl border border-line bg-paper p-5 sm:p-6 shadow-paper space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-brass-ink">
                    কমিটির আনুষ্ঠানিক ঘোষণা
                  </p>
                  <h2 className="mt-1 font-bn-display text-2xl font-bold text-emerald-deep">
                    চূড়ান্ত সিদ্ধান্ত ও ভোটিং নিয়ন্ত্রণ
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    এখানে প্রকাশিত তথ্য সাথে সাথে মূল পুনর্মিলনী পোর্টালের ব্যানারে দেখা যাবে।
                  </p>
                </div>

                <div className="flex flex-col items-start sm:items-end gap-1.5">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={draftVotingOpen}
                    onClick={() => {
                      updateDraft({ votingOpen: !draftVotingOpen });
                    }}
                    className={`inline-flex items-center gap-2.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      draftVotingOpen
                        ? 'border-[#C6DDD4] bg-emerald-soft text-emerald-deep'
                        : 'border-[#E5D3B3] bg-brass-soft text-brass-ink'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2.5 w-2.5 rounded-full ${
                        draftVotingOpen ? 'bg-success' : 'bg-brass'
                      }`}
                    />
                    <span>{draftVotingOpen ? 'ভোট গ্রহণ চালু' : 'ভোট গ্রহণ বন্ধ'}</span>
                  </button>
                  {settings.updatedAt ? (
                    <span className="text-[11px] text-muted tabular-nums">
                      সর্বশেষ আপডেট: {formatTimestamp(settings.updatedAt)}
                      {settings.updatedBy ? ` · ${settings.updatedBy}` : ''}
                    </span>
                  ) : null}
                </div>
              </div>

              {remoteUpdatedWhileDirty ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5D3B3] bg-brass-soft px-3.5 py-2 text-xs text-brass-ink">
                  <span>আপনার অসংরক্ষিত পরিবর্তনের মধ্যেই লাইভ সেটিংস আপডেট হয়েছে।</span>
                  <button
                    type="button"
                    onClick={handleReloadDraftFromLive}
                    className="font-semibold underline hover:text-emerald-deep"
                  >
                    সর্বশেষ মান লোড করুন
                  </button>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
                {/* Official Date (Display Label) */}
                <div className="space-y-2">
                  <label
                    htmlFor="official-date-input"
                    className="flex items-center gap-1.5 text-xs font-semibold text-ink"
                  >
                    <CalendarIcon size={14} className="text-brass-ink" />
                    <span>অফিশিয়াল পুনর্মিলনীর তারিখ</span>
                  </label>
                  <input
                    id="official-date-input"
                    type="text"
                    maxLength={120}
                    value={draftDate}
                    onChange={(e) => {
                      updateDraft({ officialDate: e.target.value });
                    }}
                    placeholder="যেমন: শুক্রবার, ১৫ জানুয়ারি ২০২৭"
                    className="w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-brass focus:bg-paper focus:outline-none"
                  />
                  {leadingActiveByCategory.date ? (
                    <button
                      type="button"
                      onClick={() => {
                        const top = leadingActiveByCategory.date as PollOption;
                        updateDraft({
                          officialDate: formatOptionSummaryValue(top),
                          officialEventDateIso: top.eventDate || draftEventDateIso,
                        });
                      }}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-linen px-2.5 py-1 text-[11px] font-medium text-emerald-deep hover:border-brass hover:bg-brass-soft"
                    >
                      <SparkIcon size={11} className="shrink-0 text-brass-ink" />
                      <span className="truncate">
                        #১ শীর্ষ ({toBengaliDigits(leadingActiveByCategory.date.voteCount)}):{' '}
                        {leadingActiveByCategory.date.title}
                      </span>
                    </button>
                  ) : null}
                </div>

                {/* Official Date ISO (Countdown Target) */}
                <div className="space-y-2">
                  <label
                    htmlFor="official-event-date-iso-input"
                    className="flex items-center gap-1.5 text-xs font-semibold text-ink"
                  >
                    <CalendarIcon size={14} className="text-emerald" />
                    <span>অফিশিয়াল তারিখ (কাউন্টডাউনের জন্য)</span>
                  </label>
                  <input
                    id="official-event-date-iso-input"
                    type="date"
                    value={draftEventDateIso}
                    onChange={(e) => {
                      updateDraft({ officialEventDateIso: e.target.value });
                    }}
                    className="w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-sm text-ink tabular-nums focus:border-brass focus:bg-paper focus:outline-none"
                  />
                  {leadingActiveByCategory.date?.eventDate ? (
                    <button
                      type="button"
                      onClick={() => {
                        updateDraft({
                          officialEventDateIso: leadingActiveByCategory.date?.eventDate ?? '',
                        });
                      }}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-linen px-2.5 py-1 text-[11px] font-medium text-emerald-deep hover:border-brass hover:bg-brass-soft"
                    >
                      <SparkIcon size={11} className="shrink-0 text-brass-ink" />
                      <span className="truncate tabular-nums">
                        #১ তারিখ নিন: {leadingActiveByCategory.date.eventDate}
                      </span>
                    </button>
                  ) : (
                    <p className="text-[11px] text-muted">
                      ফাঁকা থাকলে সর্বোচ্চ ভোটপ্রাপ্ত তারিখ থেকে কাউন্টডাউন চলবে।
                    </p>
                  )}
                </div>

                {/* Official Fee */}
                <div className="space-y-2">
                  <label
                    htmlFor="official-fee-input"
                    className="flex items-center gap-1.5 text-xs font-semibold text-ink"
                  >
                    <CoinIcon size={14} className="text-brass-ink" />
                    <span>চূড়ান্ত রেজিস্ট্রেশন ফি</span>
                  </label>
                  <input
                    id="official-fee-input"
                    type="text"
                    maxLength={120}
                    value={draftFee}
                    onChange={(e) => {
                      updateDraft({ officialFee: e.target.value });
                    }}
                    placeholder="যেমন: ৳১,০০০ — দিনব্যাপী আয়োজন"
                    className="w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-brass focus:bg-paper focus:outline-none"
                  />
                  {leadingActiveByCategory.fee ? (
                    <button
                      type="button"
                      onClick={() => {
                        updateDraft({
                          officialFee: formatOptionSummaryValue(
                            leadingActiveByCategory.fee as PollOption,
                          ),
                        });
                      }}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-linen px-2.5 py-1 text-[11px] font-medium text-emerald-deep hover:border-brass hover:bg-brass-soft"
                    >
                      <SparkIcon size={11} className="shrink-0 text-brass-ink" />
                      <span className="truncate">
                        #১ শীর্ষ ({toBengaliDigits(leadingActiveByCategory.fee.voteCount)}):{' '}
                        {leadingActiveByCategory.fee.feeAmount !== null
                          ? formatBdt(leadingActiveByCategory.fee.feeAmount)
                          : leadingActiveByCategory.fee.title}
                      </span>
                    </button>
                  ) : null}
                </div>

                {/* Official Spot */}
                <div className="space-y-2">
                  <label
                    htmlFor="official-spot-input"
                    className="flex items-center gap-1.5 text-xs font-semibold text-ink"
                  >
                    <MapPinIcon size={14} className="text-brass-ink" />
                    <span>চূড়ান্ত পিকনিক স্পট</span>
                  </label>
                  <input
                    id="official-spot-input"
                    type="text"
                    maxLength={160}
                    value={draftSpot}
                    onChange={(e) => {
                      updateDraft({ officialSpot: e.target.value });
                    }}
                    placeholder="যেমন: বেগম রোকেয়া গার্লস মাদ্রাসা প্রাঙ্গণ"
                    className="w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-brass focus:bg-paper focus:outline-none"
                  />
                  {leadingActiveByCategory.spot ? (
                    <button
                      type="button"
                      onClick={() => {
                        updateDraft({
                          officialSpot: formatOptionSummaryValue(
                            leadingActiveByCategory.spot as PollOption,
                          ),
                        });
                      }}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-linen px-2.5 py-1 text-[11px] font-medium text-emerald-deep hover:border-brass hover:bg-brass-soft"
                    >
                      <SparkIcon size={11} className="shrink-0 text-brass-ink" />
                      <span className="truncate">
                        #১ শীর্ষ ({toBengaliDigits(leadingActiveByCategory.spot.voteCount)}):{' '}
                        {leadingActiveByCategory.spot.title}
                      </span>
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="official-announcement-input"
                    className="text-xs font-semibold text-ink"
                  >
                    হোমপেজ ঘোষণা
                  </label>
                  <span className="text-[11px] text-muted tabular-nums">
                    {toBengaliDigits(draftAnnouncement.length)} / ৪০০
                  </span>
                </div>
                <textarea
                  id="official-announcement-input"
                  rows={3}
                  maxLength={400}
                  value={draftAnnouncement}
                  onChange={(e) => {
                    updateDraft({ announcement: e.target.value });
                  }}
                  placeholder="সকল ব্যাচের প্রাক্তন ছাত্রীদের উদ্দেশ্যে গুরুত্বপূর্ণ ঘোষণা লিখুন..."
                  className="w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-brass focus:bg-paper focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-4">
                <div className="min-w-0">
                  {saveFeedback ? (
                    <p
                      role="status"
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        saveFeedback.ok ? 'text-success' : 'text-danger'
                      }`}
                    >
                      {saveFeedback.ok ? <CheckIcon size={15} /> : <AlertIcon size={15} />}
                      <span>{saveFeedback.text}</span>
                    </p>
                  ) : (
                    <p className="text-xs text-muted">
                      কোনো ঘর ফাঁকা রাখলে সেটি হোমপেজে &ldquo;ভোট চলমান&rdquo; হিসেবে দেখাবে।
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={saveBusy}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald px-5 py-2.5 text-xs font-semibold text-paper shadow-paper transition-colors hover:bg-emerald-deep disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <CheckIcon size={15} />
                  <span>
                    {saveBusy ? 'প্রকাশ করা হচ্ছে...' : 'সেভ ও হোমপেজে প্রকাশ করুন'}
                  </span>
                </button>
              </div>
            </form>

            {/* Poll Options Moderation */}
            <div className="rounded-2xl border border-line bg-paper p-5 sm:p-6 shadow-paper space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-bn-display text-2xl font-bold text-emerald-deep">
                    ভোটের অপশন ব্যবস্থাপনা
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    কোনো প্রস্তাব স্থায়ীভাবে মুছে ফেলা হয় না — প্রয়োজনে শুধু{' '}
                    <strong>লুকান</strong> অথবা <strong>পুনরায় দেখান</strong> করা যায়।
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSeedStarterOptions()}
                  disabled={seedBusy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-linen px-4 py-2 text-xs font-semibold text-emerald-deep transition-colors hover:border-brass hover:bg-brass-soft disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <SparkIcon size={14} className="text-brass-ink" />
                  <span>
                    {seedBusy ? 'যুক্ত হচ্ছে...' : 'প্রাথমিক অপশন যুক্ত করুন'}
                  </span>
                </button>
              </div>

              {seedFeedback ? (
                <p
                  role="status"
                  className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    seedFeedback.ok
                      ? 'border-[#C6DDD4] bg-emerald-soft text-emerald-deep'
                      : 'border-[#E5C9C5] bg-[#FDF4F3] text-danger'
                  }`}
                >
                  {seedFeedback.ok ? (
                    <CheckIcon size={15} className="shrink-0 text-success" />
                  ) : (
                    <AlertIcon size={15} className="shrink-0" />
                  )}
                  <span>{seedFeedback.text}</span>
                </p>
              ) : null}

              {moderationError ? (
                <p
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-[#E5C9C5] bg-[#FDF4F3] px-3.5 py-2.5 text-xs font-medium text-danger"
                >
                  <AlertIcon size={15} className="shrink-0" />
                  <span>{moderationError}</span>
                </p>
              ) : null}

              <div className="space-y-6">
                {POLL_CATEGORIES.map((category) => {
                  const meta = CATEGORY_META[category];
                  const items = groupedOptions[category];
                  const topActiveId = leadingActiveByCategory[category]?.id ?? null;

                  return (
                    <div key={category} className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-deep">
                          <CategoryGlyph kind={meta.icon} />
                          <span>{meta.label}</span>
                        </h3>
                        <span className="text-xs text-muted tabular-nums">
                          {toBengaliDigits(items.length)}টি অপশন
                        </span>
                      </div>

                      {items.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-line bg-ivory/70 px-4 py-6 text-center text-xs text-muted">
                          এই বিভাগে এখনো কোনো অপশন নেই। উপরের &ldquo;প্রাথমিক অপশন যুক্ত করুন&rdquo;
                          বাটনে ক্লিক করুন অথবা ছাত্রীদের প্রস্তাবের অপেক্ষা করুন।
                        </div>
                      ) : (
                        <div className="overflow-x-auto scroll-rail rounded-xl border border-line">
                          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                            <thead className="bg-linen/80 border-b border-line text-xs font-semibold text-muted">
                              <tr>
                                <th scope="col" className="px-3.5 py-2.5">প্রস্তাবিত অপশন</th>
                                <th scope="col" className="px-3.5 py-2.5 text-right">ভোট</th>
                                <th scope="col" className="px-3.5 py-2.5">প্রস্তাবক</th>
                                <th scope="col" className="px-3.5 py-2.5">অবস্থা</th>
                                <th scope="col" className="px-3.5 py-2.5 text-right">দৃশ্যমানতা</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-line/80 bg-paper">
                              {items.map((opt) => {
                                const isActive = opt.status === 'active';
                                const isLeader =
                                  isActive && opt.id === topActiveId && opt.voteCount > 0;
                                const isRowBusy = toggleBusyId === opt.id;
                                return (
                                  <tr
                                    key={opt.id}
                                    className={
                                      isActive ? 'hover:bg-ivory/70' : 'bg-ivory/60 opacity-80'
                                    }
                                  >
                                    <td className="px-3.5 py-3">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-semibold text-ink">{opt.title}</span>
                                        {isLeader ? (
                                          <span className="rounded-full bg-brass-soft border border-[#E5D3B3] px-2 py-0.5 text-[10px] font-semibold text-brass-ink">
                                            #১ শীর্ষে
                                          </span>
                                        ) : null}
                                      </div>
                                      <p className="mt-0.5 text-xs text-muted">
                                        {opt.category === 'fee' && opt.feeAmount !== null
                                          ? `${formatBdt(opt.feeAmount)}${opt.subtitle ? ` · ${opt.subtitle}` : ''}`
                                          : opt.category === 'date' && opt.eventDate
                                            ? `${formatEventDate(opt.eventDate, opt.eventDate)}${opt.subtitle ? ` · ${opt.subtitle}` : ''}`
                                            : opt.location
                                              ? `${opt.location}${opt.subtitle ? ` · ${opt.subtitle}` : ''}`
                                              : opt.subtitle || '—'}
                                      </p>
                                    </td>
                                    <td className="px-3.5 py-3 text-right font-semibold text-emerald-deep tabular-nums whitespace-nowrap">
                                      {toBengaliDigits(opt.voteCount)}
                                    </td>
                                    <td className="px-3.5 py-3 whitespace-nowrap text-xs text-ink">
                                      <span className="font-medium">
                                        {opt.createdByName || 'প্রাক্তন ছাত্রী'}
                                      </span>
                                      <span className="ml-1.5 text-muted tabular-nums">
                                        (ব্যাচ {toBengaliDigits(opt.createdByBatch)})
                                      </span>
                                    </td>
                                    <td className="px-3.5 py-3 whitespace-nowrap">
                                      <span
                                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                          isActive
                                            ? 'bg-emerald-soft text-emerald'
                                            : 'bg-brass-soft text-brass-ink'
                                        }`}
                                      >
                                        {isActive ? 'দৃশ্যমান' : 'লুকানো'}
                                      </span>
                                    </td>
                                    <td className="px-3.5 py-3 text-right whitespace-nowrap">
                                      <button
                                        type="button"
                                        onClick={() => void handleToggleOption(opt)}
                                        disabled={isRowBusy}
                                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                                          isActive
                                            ? 'border-line bg-ivory text-ink hover:border-brass hover:bg-brass-soft hover:text-brass-ink'
                                            : 'border-[#C6DDD4] bg-emerald-soft text-emerald hover:bg-emerald hover:text-paper'
                                        }`}
                                      >
                                        {isActive ? <EyeOffIcon size={13} /> : <EyeIcon size={13} />}
                                        <span>
                                          {isRowBusy
                                            ? 'আপডেট হচ্ছে...'
                                            : isActive
                                              ? 'লুকান'
                                              : 'পুনরায় দেখান'}
                                        </span>
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null}

        {/* TAB 3: সিস্টেম স্ট্যাটাস */}
        {activeTab === 'setup' ? (
          <section
            id="admin-panel-setup"
            role="tabpanel"
            aria-labelledby="admin-tab-setup"
            className="space-y-6"
          >
            {/* Live Connection Status */}
            <div className="rounded-2xl border border-line bg-paper p-5 sm:p-6 shadow-paper space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bn-display text-2xl font-bold text-emerald-deep">
                    লাইভ সংযোগের অবস্থা
                  </h2>
                  <p className="text-xs text-muted">
                    Firebase প্রজেক্ট{' '}
                    <code className="rounded bg-linen px-1.5 py-0.5 text-emerald-deep font-semibold">
                      {FIREBASE_PROJECT_ID}
                    </code>
                    -এর তাৎক্ষণিক সংযোগ যাচাই।
                  </p>
                </div>

                <a
                  href={FIREBASE_CONSOLE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-ivory px-3.5 py-2 text-xs font-semibold text-emerald-deep hover:border-brass hover:bg-brass-soft"
                >
                  <ExternalLinkIcon size={14} />
                  <span>Firebase Console খুলুন</span>
                </a>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      name: 'Authentication (অ্যাডমিন সেশন)',
                      detail: verifiedEmail
                        ? `যাচাইকৃত সেশন: ${verifiedEmail}`
                        : 'যাচাইকৃত অ্যাডমিন সেশন সক্রিয়',
                      err: null,
                    },
                    {
                      name: 'registrations কালেকশন',
                      detail: `${toBengaliDigits(registrations.length)}টি নিবন্ধন সিঙ্ক করা হয়েছে`,
                      err: registrationsError,
                    },
                    {
                      name: 'poll_options কালেকশন',
                      detail: `${toBengaliDigits(pollOptions.length)}টি অপশন (${toBengaliDigits(activeOptionsCount)}টি সক্রিয়)`,
                      err: pollOptionsError,
                    },
                    {
                      name: 'reunion_config / settings',
                      detail: settings.votingOpen
                        ? 'সিঙ্ক সম্পন্ন · ভোট গ্রহণ চালু'
                        : 'সিঙ্ক সম্পন্ন · ভোট গ্রহণ বন্ধ',
                      err: settingsError,
                    },
                  ] as const
                ).map((item) => {
                  const ok = item.err === null;
                  return (
                    <div
                      key={item.name}
                      className={`rounded-xl border p-4 ${
                        ok
                          ? 'border-[#C6DDD4] bg-emerald-soft/45'
                          : 'border-[#E5C9C5] bg-[#FDF4F3]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-ink">{item.name}</p>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            ok
                              ? 'bg-emerald-soft text-emerald'
                              : 'bg-paper text-danger border border-[#E5C9C5]'
                          }`}
                        >
                          {ok ? <CheckIcon size={12} /> : <AlertIcon size={12} />}
                          {ok ? 'সংযুক্ত' : 'ত্রুটি'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-muted leading-relaxed">
                        {ok ? item.detail : `${item.err?.code}: ${item.err?.message}`}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Copyable Setup Checklist */}
            <div className="rounded-2xl border border-line bg-paper p-5 sm:p-6 shadow-paper space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bn-display text-2xl font-bold text-emerald-deep">
                    প্রজেক্ট চেকলিস্ট ({FIREBASE_PROJECT_ID})
                  </h2>
                  <p className="text-xs text-muted">
                    নিরাপদ নিবন্ধন, লাইভ ভোটিং ও অ্যাডমিন নিরাপত্তার জন্য প্রয়োজনীয় এককালীন ধাপসমূহ।
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopyText('all', allChecklistText)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald px-3.5 py-2 text-xs font-semibold text-paper hover:bg-emerald-deep"
                >
                  {copiedId === 'all' ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                  <span>
                    {copiedId === 'all' ? 'পুরো চেকলিস্ট কপি হয়েছে' : 'পুরো চেকলিস্ট কপি করুন'}
                  </span>
                </button>
              </div>

              {copyError ? (
                <p className="text-xs font-medium text-danger">{copyError}</p>
              ) : null}

              <ol className="divide-y divide-line/80 rounded-xl border border-line bg-ivory/60">
                {SETUP_STEPS.map((step) => {
                  const isCopied = copiedId === step.id;
                  return (
                    <li
                      key={step.id}
                      className="p-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="space-y-1 min-w-0">
                        <h3 className="text-sm font-semibold text-emerald-deep">{step.title}</h3>
                        <p className="text-xs text-muted leading-relaxed">{step.detail}</p>
                        <code className="mt-1 inline-block max-w-full overflow-x-auto rounded border border-line bg-paper px-2 py-1 text-[11px] text-ink">
                          {step.copyText}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyText(step.id, step.copyText)}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-emerald-deep hover:border-brass hover:bg-brass-soft"
                      >
                        {isCopied ? (
                          <CheckIcon size={13} className="text-success" />
                        ) : (
                          <CopyIcon size={13} />
                        )}
                        <span>{isCopied ? 'কপি হয়েছে' : 'কপি'}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}

interface AdminAuthState {
  user: User | null;
  emailVerified: boolean;
  isMatchedEmail: boolean;
  ready: boolean;
  checking: boolean;
}

export function AdminConsole() {
  const authSeqRef = useRef(0);
  const [authState, setAuthState] = useState<AdminAuthState>({
    user: null,
    emailVerified: false,
    isMatchedEmail: false,
    ready: false,
    checking: true,
  });
  const [redirectError, setRedirectError] = useState<string | null>(null);

  const [registrations, setRegistrations] = useState<StudentRegistration[]>([]);
  const [pollOptions, setPollOptions] = useState<PollOption[]>([]);
  const [settings, setSettings] = useState<ReunionSettings>(DEFAULT_REUNION_SETTINGS);
  const [registrationsError, setRegistrationsError] = useState<FirebaseErrorInfo | null>(null);
  const [pollOptionsError, setPollOptionsError] = useState<FirebaseErrorInfo | null>(null);
  const [settingsError, setSettingsError] = useState<FirebaseErrorInfo | null>(null);
  const [regLoadedUid, setRegLoadedUid] = useState<string | null>(null);
  const [pollLoadedUid, setPollLoadedUid] = useState<string | null>(null);
  const [cfgLoadedUid, setCfgLoadedUid] = useState<string | null>(null);

  function clearPrivateData() {
    setRegistrations([]);
    setPollOptions([]);
    setSettings(DEFAULT_REUNION_SETTINGS);
    setRegistrationsError(null);
    setPollOptionsError(null);
    setSettingsError(null);
    setRegLoadedUid(null);
    setPollLoadedUid(null);
    setCfgLoadedUid(null);
  }

  useEffect(() => {
    let active = true;
    void completeRedirectSignIn().then((res) => {
      if (active && res.errorMessage) {
        setRedirectError(res.errorMessage);
      }
    });

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      authSeqRef.current += 1;
      const seq = authSeqRef.current;

      if (!nextUser || nextUser.isAnonymous) {
        clearPrivateData();
        setAuthState({
          user: nextUser,
          emailVerified: false,
          isMatchedEmail: false,
          ready: true,
          checking: false,
        });
        return;
      }

      setRedirectError(null);
      // Reset authorized state immediately while verifying SHA-256 hash asynchronously.
      clearPrivateData();
      setAuthState({
        user: nextUser,
        emailVerified: nextUser.emailVerified === true,
        isMatchedEmail: false,
        ready: true,
        checking: true,
      });

      void isAuthorizedAdminEmail(nextUser.email)
        .then((matched) => {
          if (authSeqRef.current !== seq) {
            return;
          }
          const verified = nextUser.emailVerified === true;
          if (!matched || !verified) {
            clearPrivateData();
          }
          setAuthState({
            user: nextUser,
            emailVerified: verified,
            isMatchedEmail: matched,
            ready: true,
            checking: false,
          });
        })
        .catch(() => {
          if (authSeqRef.current !== seq) {
            return;
          }
          clearPrivateData();
          setAuthState({
            user: nextUser,
            emailVerified: false,
            isMatchedEmail: false,
            ready: true,
            checking: false,
          });
        });
    });

    return () => {
      active = false;
      authSeqRef.current += 1;
      unsubscribe();
    };
  }, []);

  const authorizedUser =
    !authState.checking &&
    authState.user !== null &&
    !authState.user.isAnonymous &&
    authState.isMatchedEmail &&
    authState.emailVerified
      ? authState.user
      : null;
  const authorizedUid = authorizedUser?.uid ?? null;

  useEffect(() => {
    if (!authorizedUid) {
      return;
    }

    const unsubReg = subscribeAllRegistrationsAdmin(
      (rows) => {
        setRegistrations(rows);
        setRegistrationsError(null);
        setRegLoadedUid(authorizedUid);
      },
      (err) => {
        setRegistrationsError(err);
        setRegLoadedUid(authorizedUid);
      },
    );

    const unsubPolls = subscribePollOptions(
      (options) => {
        setPollOptions(options);
        setPollOptionsError(null);
        setPollLoadedUid(authorizedUid);
      },
      (err) => {
        setPollOptionsError(err);
        setPollLoadedUid(authorizedUid);
      },
      true,
    );

    const unsubSettings = subscribeReunionSettings(
      (nextSettings) => {
        setSettings(nextSettings);
        setSettingsError(null);
        setCfgLoadedUid(authorizedUid);
      },
      (err) => {
        setSettingsError(err);
        setCfgLoadedUid(authorizedUid);
      },
    );

    return () => {
      unsubReg();
      unsubPolls();
      unsubSettings();
    };
  }, [authorizedUid]);

  async function handleSignOut() {
    authSeqRef.current += 1;
    setRedirectError(null);
    clearPrivateData();
    await signOutCurrentUser();
  }

  async function handleReloadUser() {
    const current = auth.currentUser;
    if (!current) {
      return;
    }
    authSeqRef.current += 1;
    const seq = authSeqRef.current;
    setAuthState((prev) => ({ ...prev, checking: true }));

    await current.reload();
    await current.getIdToken(true);
    const refreshed = auth.currentUser;
    const matched = refreshed ? await isAuthorizedAdminEmail(refreshed.email) : false;

    if (authSeqRef.current !== seq) {
      return;
    }
    const verified = refreshed?.emailVerified === true;
    if (!matched || !verified) {
      clearPrivateData();
    }
    setAuthState({
      user: refreshed,
      emailVerified: verified,
      isMatchedEmail: matched,
      ready: true,
      checking: false,
    });
  }

  if (!authState.ready || authState.checking) {
    return (
      <main
        id="main-content"
        className="min-h-[100dvh] bg-ivory px-4 flex flex-col items-center justify-center text-center"
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-paper p-1.5 ring-1 ring-brass/60 shadow-paper animate-pulse">
          <Image
            src="/images/brgm-logo.png"
            alt="বেগম রোকেয়া গার্লস মাদ্রাসা লোগো"
            width={52}
            height={52}
            priority
            className="h-full w-full object-contain"
          />
        </div>
        <p className="mt-4 font-bn-display text-xl font-semibold text-emerald-deep">
          অ্যাডমিন অনুমোদন যাচাই করা হচ্ছে...
        </p>
        <p className="mt-1 text-xs text-muted">
          অনুগ্রহ করে কিছু মুহূর্ত অপেক্ষা করুন
        </p>
      </main>
    );
  }

  if (!authorizedUser) {
    return (
      <AdminAuthGate
        currentUser={authState.user}
        isMatchedAdminEmail={authState.isMatchedEmail}
        initialError={redirectError}
        onSignOut={handleSignOut}
        onReloadUser={handleReloadUser}
      />
    );
  }

  const dataLoading =
    regLoadedUid !== authorizedUid ||
    pollLoadedUid !== authorizedUid ||
    cfgLoadedUid !== authorizedUid;

  return (
    <AdminDashboard
      adminUser={authorizedUser}
      registrations={registrations}
      pollOptions={pollOptions}
      settings={settings}
      registrationsError={registrationsError}
      pollOptionsError={pollOptionsError}
      settingsError={settingsError}
      dataLoading={dataLoading}
      onSignOut={handleSignOut}
    />
  );
}
