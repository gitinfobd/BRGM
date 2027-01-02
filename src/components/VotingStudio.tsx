'use client';

import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ConsensusBar } from '@/components/ConsensusBar';
import {
  AlertIcon,
  CalendarIcon,
  CheckIcon,
  CoinIcon,
  LockIcon,
  MapPinIcon,
  PlusIcon,
  ShieldIcon,
  SparkIcon,
  UsersIcon,
} from '@/components/Icons';
import { ProposalComposer } from '@/components/ProposalComposer';
import { castVote, formatFirebaseError } from '@/lib/firestore';
import {
  formatBdt,
  formatEventDate,
  POLL_CATEGORIES,
  sanitizeHttpsUrl,
  toBengaliDigits,
  type CastVoteVoterMeta,
  type PollCategory,
  type PollOption,
  type PollVote,
  type ReunionSettings,
  type StudentRegistration,
} from '@/types/reunion';

export interface VotingStudioProps {
  uid: string | null;
  authUser: {
    uid: string;
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
  } | null;
  studentRegistration: StudentRegistration | null;
  options: PollOption[];
  allVotes: PollVote[];
  myVotes: Partial<Record<PollCategory, string>>;
  settings: ReunionSettings;
  loading?: boolean;
  firebaseError?: string | null;
  onScrollToRegister: () => void;
  onSignInGoogle: () => Promise<void>;
}

interface TabConfig {
  id: PollCategory;
  label: string;
  prompt: string;
  emptyText: string;
  officialKey: 'officialDate' | 'officialFee' | 'officialSpot';
}

const TAB_CONFIGS: readonly TabConfig[] = [
  {
    id: 'date',
    label: 'পুনর্মিলনীর তারিখ',
    prompt: 'সব ব্যাচের শিক্ষার্থীদের জন্য সবচেয়ে সুবিধাজনক তারিখটি নির্বাচন করুন।',
    emptyText: 'এখনো কোনো তারিখ প্রস্তাব করা হয়নি — প্রথম তারিখটি আপনিই যোগ করুন।',
    officialKey: 'officialDate',
  },
  {
    id: 'fee',
    label: 'রেজিস্ট্রেশন ফি',
    prompt: 'সবার অংশগ্রহণের জন্য একটি ন্যায্য ও সামঞ্জস্যপূর্ণ চাঁদা / ফি নির্ধারণ করুন।',
    emptyText: 'এখনো কোনো চাঁদা বা ফি প্রস্তাব করা হয়নি — প্রথম প্রস্তাবটি আপনিই দিন।',
    officialKey: 'officialFee',
  },
  {
    id: 'spot',
    label: 'পিকনিক স্পট',
    prompt: 'নিরাপদ, আরামদায়ক ও স্মরণীয় একটি ভেন্যুর পক্ষে আপনার ভোট দিন।',
    emptyText: 'এখনো কোনো পিকনিক স্পট প্রস্তাব করা হয়নি — আপনার পছন্দের জায়গাটি যোগ করুন।',
    officialKey: 'officialSpot',
  },
];

function TabIcon({ category }: { category: PollCategory }) {
  if (category === 'date') {
    return <CalendarIcon size={16} className="shrink-0" />;
  }
  if (category === 'fee') {
    return <CoinIcon size={16} className="shrink-0" />;
  }
  return <MapPinIcon size={16} className="shrink-0" />;
}

function GoogleMark() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29A7.18 7.18 0 0 1 4.9 12c0-.79.14-1.57.37-2.29V6.62H1.29A11.96 11.96 0 0 0 0 12c0 1.92.46 3.74 1.29 5.38l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
      />
    </svg>
  );
}

function buildVoterMeta(reg: StudentRegistration): CastVoteVoterMeta {
  if (reg.showNamePublicly) {
    return {
      voterName: reg.fullName.trim().slice(0, 80) || 'প্রাক্তন শিক্ষার্থী',
      voterNickName: (reg.nickName ?? '').trim().slice(0, 50),
      voterBatch: reg.batch,
      voterPhotoURL: sanitizeHttpsUrl(reg.photoURL),
    };
  }
  return {
    voterName: 'প্রাক্তন শিক্ষার্থী',
    voterNickName: '',
    voterBatch: reg.batch,
    voterPhotoURL: '',
  };
}

function getVoterInitial(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return 'ছ';
  }
  return Array.from(trimmed)[0] ?? 'ছ';
}

function VoterAvatar({
  photoURL,
  name,
  size = 'sm',
  ring = false,
}: {
  photoURL: string;
  name: string;
  size?: 'xs' | 'sm';
  ring?: boolean;
}) {
  const [failedUrl, setFailedUrl] = useState<string>('');
  const safeUrl = sanitizeHttpsUrl(photoURL);
  const showImage = safeUrl.length > 0 && failedUrl !== safeUrl;
  const dimClass = size === 'xs' ? 'h-6 w-6 text-[10px]' : 'h-8 w-8 text-xs';
  const ringClass = ring ? 'ring-2 ring-paper' : 'border border-brass/35';

  if (showImage) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={safeUrl}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(safeUrl)}
        className={`${dimClass} ${ringClass} shrink-0 rounded-full bg-linen object-cover`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${dimClass} ${ringClass} flex shrink-0 items-center justify-center rounded-full bg-emerald-soft font-semibold text-emerald`}
    >
      {getVoterInitial(name)}
    </span>
  );
}

function getFormattedOptionDisplay(option: PollOption): {
  primaryTitle: string;
  secondaryLabel: string;
} {
  if (option.category === 'date' && option.eventDate.trim().length > 0) {
    const formatted = formatEventDate(option.eventDate, option.title);
    const rawTitle = option.title.trim();
    const showAltTitle =
      rawTitle.length > 0 &&
      rawTitle.toLowerCase() !== formatted.toLowerCase() &&
      rawTitle !== option.eventDate.trim();
    return {
      primaryTitle: formatted,
      secondaryLabel: showAltTitle ? rawTitle : '',
    };
  }
  if (option.category === 'fee' && option.feeAmount !== null) {
    const formatted = formatBdt(option.feeAmount);
    const rawTitle = option.title.trim();
    const isRedundant =
      rawTitle.length === 0 ||
      rawTitle.toLowerCase() === formatted.toLowerCase() ||
      rawTitle.replace(/[\s,৳০-৯]/g, '') === '' ||
      rawTitle.replace(/[\s,৳]/g, '') === String(Math.round(option.feeAmount));
    return {
      primaryTitle: formatted,
      secondaryLabel: isRedundant ? '' : rawTitle,
    };
  }
  return {
    primaryTitle: option.title,
    secondaryLabel: '',
  };
}

export function VotingStudio({
  uid,
  authUser,
  studentRegistration,
  options,
  allVotes,
  myVotes,
  settings,
  loading = false,
  firebaseError = null,
  onScrollToRegister,
  onSignInGoogle,
}: VotingStudioProps) {
  const [activeCategory, setActiveCategory] = useState<PollCategory>('date');
  const [expandedComposer, setExpandedComposer] = useState<Record<PollCategory, boolean>>({
    date: false,
    fee: false,
    spot: false,
  });
  const [expandedVoterOptionIds, setExpandedVoterOptionIds] = useState<Record<string, boolean>>({});
  const [pendingOptionId, setPendingOptionId] = useState<string | null>(null);
  const [pendingCategory, setPendingCategory] = useState<PollCategory | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const tabRefs = useRef<Partial<Record<PollCategory, HTMLButtonElement | null>>>({});

  const activeOptions = useMemo(
    () => options.filter((opt) => opt.status === 'active'),
    [options],
  );

  const votesByOption = useMemo(() => {
    const map = new Map<string, PollVote[]>();
    for (const vote of allVotes) {
      const list = map.get(vote.optionId);
      if (list) {
        list.push(vote);
      } else {
        map.set(vote.optionId, [vote]);
      }
    }
    return map;
  }, [allVotes]);

  const currentTabConfig =
    TAB_CONFIGS.find((tab) => tab.id === activeCategory) ?? TAB_CONFIGS[0];

  const categoryOptions = useMemo(() => {
    const filtered = activeOptions.filter((opt) => opt.category === activeCategory);
    return [...filtered].sort((a, b) => b.voteCount - a.voteCount);
  }, [activeOptions, activeCategory]);

  const totalCategoryVotes = useMemo(
    () => categoryOptions.reduce((sum, opt) => sum + opt.voteCount, 0),
    [categoryOptions],
  );

  const maxVotes = useMemo(
    () => categoryOptions.reduce((max, opt) => (opt.voteCount > max ? opt.voteCount : max), 0),
    [categoryOptions],
  );

  const leaderCount = useMemo(
    () =>
      maxVotes > 0 ? categoryOptions.filter((opt) => opt.voteCount === maxVotes).length : 0,
    [categoryOptions, maxVotes],
  );

  const currentMyVoteId = myVotes[activeCategory] ?? null;
  const officialConfirmedValue = settings[currentTabConfig.officialKey].trim();
  const isSignedIn = authUser !== null;
  const isRegistered = studentRegistration !== null;
  const votesCastCount = POLL_CATEGORIES.filter((cat) => Boolean(myVotes[cat])).length;

  const activeVoterMeta = useMemo(
    () => (studentRegistration ? buildVoterMeta(studentRegistration) : undefined),
    [studentRegistration],
  );

  function handleSelectCategory(next: PollCategory) {
    setActiveCategory(next);
    setActionError(null);
    setActionNotice(null);
  }

  function handleToggleVoters(optionId: string) {
    setExpandedVoterOptionIds((prev) => ({ ...prev, [optionId]: !prev[optionId] }));
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIdx = (idx + 1) % TAB_CONFIGS.length;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (idx - 1 + TAB_CONFIGS.length) % TAB_CONFIGS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = TAB_CONFIGS.length - 1;
    }
    if (nextIdx === null) {
      return;
    }
    e.preventDefault();
    const nextCat = TAB_CONFIGS[nextIdx].id;
    handleSelectCategory(nextCat);
    tabRefs.current[nextCat]?.focus();
  }

  function handleJumpToComposer() {
    if (!isSignedIn) {
      void handleGoogleSignInClick();
      return;
    }
    if (!isRegistered) {
      onScrollToRegister();
      return;
    }
    setExpandedComposer((prev) => ({ ...prev, [activeCategory]: true }));
    window.setTimeout(() => {
      document
        .getElementById(`proposal-composer-${activeCategory}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  }

  async function handleGoogleSignInClick() {
    if (signingIn) {
      return;
    }
    setActionError(null);
    setSigningIn(true);
    try {
      await onSignInGoogle();
    } catch (err) {
      setActionError(formatFirebaseError(err).message);
    } finally {
      setSigningIn(false);
    }
  }

  async function executeVote(optionId: string, category: PollCategory): Promise<boolean> {
    if (!settings.votingOpen) {
      setActionError('কমিটির পক্ষ থেকে বর্তমানে ভোট গ্রহণ বন্ধ রাখা হয়েছে।');
      return false;
    }
    if (!authUser) {
      setActionError('ভোট দেওয়ার জন্য অনুগ্রহ করে আগে Google দিয়ে লগইন করুন।');
      return false;
    }
    if (!studentRegistration) {
      onScrollToRegister();
      return false;
    }
    if (pendingCategory !== null) {
      return false;
    }

    setActionError(null);
    setActionNotice(null);
    setPendingOptionId(optionId);
    setPendingCategory(category);

    try {
      const activeUid = uid ?? authUser.uid;
      if (!activeUid) {
        setActionError('আপনার লগইন সেশন পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
        return false;
      }

      const outcome = await castVote(activeUid, category, optionId, activeVoterMeta);
      if (outcome === 'added') {
        setActionNotice('আপনার ভোট সফলভাবে লাইভ তালিকায় সংরক্ষিত হয়েছে।');
      } else if (outcome === 'switched') {
        setActionNotice('আপনার ভোট সফলভাবে নতুন অপশনে পরিবর্তন হয়েছে।');
      } else {
        setActionNotice('এই বিভাগ থেকে আপনার ভোটটি সরিয়ে নেওয়া হয়েছে।');
      }
      return true;
    } catch (err) {
      setActionError(formatFirebaseError(err).message);
      return false;
    } finally {
      setPendingOptionId(null);
      setPendingCategory(null);
    }
  }

  const hasError = Boolean(actionError || firebaseError);

  return (
    <section
      id="vote"
      aria-labelledby="voting-studio-heading"
      className="scroll-mt-24 border-t border-line/80 bg-ivory py-16 md:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Editorial Heading */}
        <div className="mb-8 flex flex-col gap-5 md:mb-10 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="h-px w-8 bg-brass" />
              <span className="text-xs font-semibold tracking-[0.08em] text-brass-ink">
                পুনর্মিলনী মতামত জরিপ
              </span>
            </div>
            <h2
              id="voting-studio-heading"
              className="font-bn-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl lg:text-[2.55rem] lg:leading-[1.15]"
            >
              পুনর্মিলনীর মতামত ও ভোটিং স্টুডিও
            </h2>
            <p className="text-base leading-relaxed text-muted sm:text-lg">
              আপনার পছন্দের তারিখ, চাঁদা/ফি ও পিকনিক স্পট নির্ধারণ করুন — সবার মতামতেই চূড়ান্ত সিদ্ধান্ত হবে
            </p>
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald/20 bg-emerald-soft/65 px-3 py-1 text-xs font-medium text-emerald">
              <ShieldIcon size={13} className="shrink-0" />
              <span>স্বচ্ছ ভোটিং — সবাই দেখতে পাবে কে কোন অপশনে ভোট দিয়েছেন (মোবাইল নম্বর গোপন)</span>
            </p>
          </div>

          {/* Live status pills */}
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold tracking-wide ${
                settings.votingOpen
                  ? 'border-emerald/25 bg-emerald-soft text-emerald'
                  : 'border-brass/35 bg-brass-soft text-brass-ink'
              }`}
            >
              {settings.votingOpen ? (
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-emerald"
                />
              ) : (
                <LockIcon size={13} />
              )}
              {settings.votingOpen ? 'ভোট গ্রহণ চলছে' : 'ভোট গ্রহণ বন্ধ'}
            </span>

            {isRegistered ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium tabular-nums text-ink shadow-paper">
                <CheckIcon size={13} className="text-emerald" />
                {toBengaliDigits(votesCastCount)}/৩ বিভাগে ভোট দিয়েছেন
              </span>
            ) : null}
          </div>
        </div>

        {/* Summary strip across all 3 categories */}
        <div className="mb-8 md:mb-10">
          <ConsensusBar
            options={activeOptions}
            settings={settings}
            activeCategory={activeCategory}
            onSelectCategory={handleSelectCategory}
            loading={loading}
          />
        </div>

        {/* Main Studio Ledger Container */}
        <div className="overflow-hidden rounded-3xl border border-line bg-paper shadow-card">
          {/* WAI-ARIA Tablist */}
          <div
            role="tablist"
            aria-label="পুনর্মিলনীর ভোটের বিভাগসমূহ"
            className="scroll-rail flex overflow-x-auto border-b border-line bg-linen/50 px-2 pt-2 sm:px-4"
          >
            {TAB_CONFIGS.map((tab, idx) => {
              const isActive = activeCategory === tab.id;
              const optionCount = activeOptions.filter((opt) => opt.category === tab.id).length;
              const hasVotedHere = Boolean(myVotes[tab.id]);

              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  id={`poll-tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  aria-controls={`poll-panel-${tab.id}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => handleSelectCategory(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`relative flex shrink-0 items-center gap-2.5 rounded-t-xl border border-b-0 px-4 py-3 text-left transition-colors duration-200 sm:px-5 sm:py-3.5 ${
                    isActive
                      ? 'border-line bg-paper text-emerald'
                      : 'border-transparent bg-transparent text-muted hover:text-ink'
                  }`}
                >
                  <TabIcon category={tab.id} />
                  <span className="whitespace-nowrap text-sm font-semibold">{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                      isActive ? 'bg-emerald-soft text-emerald' : 'bg-line/60 text-muted'
                    }`}
                  >
                    {toBengaliDigits(optionCount)}
                  </span>
                  {hasVotedHere ? (
                    <span
                      title="এই বিভাগে আপনি ভোট দিয়েছেন"
                      className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald text-paper"
                    >
                      <CheckIcon size={10} strokeWidth={2.5} />
                    </span>
                  ) : null}
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-px h-px bg-paper"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Active Tabpanel */}
          <div
            id={`poll-panel-${activeCategory}`}
            role="tabpanel"
            aria-labelledby={`poll-tab-${activeCategory}`}
            className="space-y-6 p-5 sm:p-7 lg:p-8"
          >
            {/* Panel header bar */}
            <div className="flex flex-col gap-4 border-b border-line/80 pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="font-bn-display text-2xl font-semibold text-ink">
                    {currentTabConfig.label}
                  </h3>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-ivory px-2.5 py-0.5 text-xs font-medium tabular-nums text-muted">
                    এই বিভাগে {toBengaliDigits(totalCategoryVotes)}টি নিবন্ধিত ভোট
                  </span>
                </div>
                <p className="text-sm text-muted">{currentTabConfig.prompt}</p>
              </div>

              {isRegistered && settings.votingOpen ? (
                <button
                  type="button"
                  onClick={handleJumpToComposer}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-brass/45 bg-brass-soft px-3.5 py-2 text-xs font-semibold text-brass-ink transition-colors hover:border-brass hover:bg-brass/15 active:scale-[0.98]"
                >
                  <PlusIcon size={14} />
                  নতুন অপশন যোগ করুন
                </button>
              ) : null}
            </div>

            {/* Official confirmed banner (if pinned by admin) */}
            {officialConfirmedValue.length > 0 ? (
              <div className="flex items-start gap-3 rounded-2xl border border-brass/45 bg-brass-soft/80 px-4 py-3.5 text-sm text-ink">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-brass/40 bg-paper text-brass-ink">
                  <ShieldIcon size={16} />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-wide text-brass-ink">
                    চূড়ান্ত সিদ্ধান্ত
                  </p>
                  <p className="font-bn-display text-xl font-semibold leading-snug text-ink">
                    {officialConfirmedValue}
                  </p>
                  <p className="text-xs text-muted">
                    স্বচ্ছতার জন্য সবার মতামত ও ভোটদাতাদের তালিকা নিচে সংরক্ষিত রয়েছে।
                  </p>
                </div>
              </div>
            ) : null}

            {/* Smart Login / Registration Gate (keeps standings & voter lists 100% visible!) */}
            {!loading && !isSignedIn && settings.votingOpen ? (
              <div className="flex flex-col gap-3 rounded-2xl border border-brass/35 bg-ivory px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-ink">
                    ভোট দিতে বা নতুন অপশন প্রস্তাব করতে Google দিয়ে লগইন করে রেজিস্ট্রেশন করুন
                  </p>
                  <p className="text-xs leading-relaxed text-muted">
                    লাইভ ফলাফল ও কে কাকে ভোট দিয়েছেন তা সবার জন্য উন্মুক্ত।
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleGoogleSignInClick()}
                    disabled={signingIn}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-emerald/25 bg-paper px-4 py-2.5 text-sm font-semibold text-ink shadow-paper transition-colors hover:border-emerald/50 hover:bg-emerald-soft/40 active:scale-[0.98] disabled:opacity-60"
                  >
                    <GoogleMark />
                    <span>{signingIn ? 'প্রবেশ হচ্ছে...' : 'Google দিয়ে লগইন'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onScrollToRegister}
                    className="inline-flex shrink-0 items-center justify-center rounded-xl bg-emerald px-4 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-emerald-deep active:scale-[0.98]"
                  >
                    রেজিস্ট্রেশন ফর্মে যান
                  </button>
                </div>
              </div>
            ) : !loading && isSignedIn && !isRegistered && settings.votingOpen ? (
              <div className="flex flex-col gap-3 rounded-2xl border border-brass/35 bg-ivory px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-ink">
                    ভোট দিতে উপরে রেজিস্ট্রেশন ফর্মটি পূরণ করুন
                  </p>
                  <p className="text-xs leading-relaxed text-muted">
                    নিবন্ধন শেষ করলেই আপনার নাম ও ব্যাচসহ স্বচ্ছ ভোট দিতে পারবেন।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onScrollToRegister}
                  className="inline-flex shrink-0 items-center justify-center rounded-xl bg-emerald px-4 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-emerald-deep active:scale-[0.98]"
                >
                  রেজিস্ট্রেশন ফর্মে যান
                </button>
              </div>
            ) : null}

            {/* Voting closed by admin notice */}
            {!settings.votingOpen ? (
              <div className="flex items-start gap-3 rounded-2xl border border-line bg-linen/70 px-4 py-3.5 text-sm text-ink">
                <LockIcon size={18} className="mt-0.5 shrink-0 text-brass-ink" />
                <div className="space-y-1">
                  <p className="font-semibold text-ink">
                    কমিটির পক্ষ থেকে ভোট গ্রহণ আপাতত বন্ধ রাখা হয়েছে।
                  </p>
                  <p className="text-xs text-muted">
                    {settings.announcement.trim().length > 0
                      ? settings.announcement
                      : 'চূড়ান্ত প্রস্তুতি নিশ্চিত করা পর্যন্ত পূর্ববর্তী ভোটের ফলাফল ও তালিকা নিচে দেখা যাবে।'}
                  </p>
                </div>
              </div>
            ) : null}

            {/* Calm inline error / live notice */}
            {hasError ? (
              <div
                role="alert"
                aria-live="assertive"
                className="flex items-start justify-between gap-3 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
              >
                <span className="flex items-start gap-2.5">
                  <AlertIcon size={16} className="mt-0.5 shrink-0" />
                  <span>{actionError ?? firebaseError}</span>
                </span>
                {actionError ? (
                  <button
                    type="button"
                    onClick={() => setActionError(null)}
                    className="shrink-0 text-xs font-semibold underline"
                  >
                    বন্ধ করুন
                  </button>
                ) : null}
              </div>
            ) : null}

            {actionNotice ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center justify-between gap-3 rounded-xl border border-emerald/25 bg-emerald-soft/65 px-4 py-2.5 text-sm text-emerald"
              >
                <span className="flex items-center gap-2">
                  <CheckIcon size={15} className="shrink-0" />
                  <span>{actionNotice}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setActionNotice(null)}
                  className="shrink-0 text-xs font-semibold opacity-80 hover:opacity-100"
                >
                  বন্ধ করুন
                </button>
              </div>
            ) : null}

            {/* Option Ledger */}
            {loading ? (
              <div className="space-y-3" aria-busy="true" aria-label="ভোটের তালিকা লোড হচ্ছে">
                {[0, 1, 2].map((slot) => (
                  <div
                    key={slot}
                    className="flex flex-col gap-4 rounded-2xl border border-line bg-ivory/60 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex-1 space-y-2.5">
                      <div className="h-5 w-48 animate-pulse rounded bg-linen" />
                      <div className="h-3.5 w-72 max-w-full animate-pulse rounded bg-linen/80" />
                      <div className="h-3 w-36 animate-pulse rounded bg-linen/70" />
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="h-8 w-16 animate-pulse rounded bg-linen" />
                      <div className="h-10 w-28 animate-pulse rounded-xl bg-linen" />
                    </div>
                  </div>
                ))}
              </div>
            ) : categoryOptions.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-ivory/70 px-6 py-12 text-center">
                <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-brass/35 bg-brass-soft text-brass-ink">
                  <TabIcon category={activeCategory} />
                </span>
                <h4 className="font-bn-display text-2xl font-semibold text-ink">
                  {currentTabConfig.label} বিভাগে এখনো কোনো প্রস্তাব নেই
                </h4>
                <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">
                  {currentTabConfig.emptyText}
                </p>
                {!isRegistered ? (
                  <button
                    type="button"
                    onClick={!isSignedIn ? () => void handleGoogleSignInClick() : onScrollToRegister}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-emerald-deep active:scale-[0.98]"
                  >
                    {!isSignedIn ? 'Google দিয়ে লগইন করুন' : 'প্রথম প্রস্তাব দিতে নিবন্ধন করুন'}
                  </button>
                ) : null}
              </div>
            ) : (
              <ul className="space-y-3.5" aria-label={`${currentTabConfig.label} ভোটের অপশনসমূহ`}>
                {categoryOptions.map((option, index) => {
                  const isMyVote = currentMyVoteId === option.id;
                  const isLeading = maxVotes > 0 && option.voteCount === maxVotes;
                  const isTiedLeader = isLeading && leaderCount > 1;
                  const percentage =
                    totalCategoryVotes > 0
                      ? Math.round((option.voteCount / totalCategoryVotes) * 100)
                      : 0;
                  const fillRatio =
                    totalCategoryVotes > 0
                      ? Math.min(1, option.voteCount / totalCategoryVotes)
                      : 0;

                  const { primaryTitle, secondaryLabel } = getFormattedOptionDisplay(option);
                  const optionVoters = votesByOption.get(option.id) ?? [];
                  const previewVoters = optionVoters.slice(0, 5);
                  const extraVoterCount = Math.max(0, optionVoters.length - previewVoters.length);
                  const isVotersExpanded = Boolean(expandedVoterOptionIds[option.id]);

                  const isThisPending = pendingOptionId === option.id;
                  const isAnyPendingInCat = pendingCategory === activeCategory;
                  const canVoteNow = isRegistered && settings.votingOpen && !isAnyPendingInCat;

                  let buttonLabel = 'ভোট দিন';
                  if (isThisPending) {
                    buttonLabel = 'সংরক্ষণ হচ্ছে...';
                  } else if (isMyVote) {
                    buttonLabel = 'আপনার ভোট';
                  } else if (currentMyVoteId !== null) {
                    buttonLabel = 'ভোট পরিবর্তন করুন';
                  }

                  return (
                    <li
                      key={option.id}
                      className={`group relative overflow-hidden rounded-2xl border transition-all duration-200 ${
                        isMyVote
                          ? 'border-emerald bg-paper ring-1 ring-emerald/25'
                          : isLeading
                            ? 'border-brass/45 bg-paper'
                            : 'border-line bg-paper hover:border-emerald/35'
                      }`}
                    >
                      {/* Animated percentage background wash using GPU transform */}
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-0 origin-left transition-transform duration-700 ease-out ${
                          isMyVote
                            ? 'bg-emerald-soft/45'
                            : isLeading
                              ? 'bg-brass-soft/55'
                              : 'bg-linen/50'
                        }`}
                        style={{ transform: `scaleX(${fillRatio})` }}
                      />

                      {/* Brass left accent rule for leading item(s) */}
                      {isLeading ? (
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-y-0 left-0 w-1 ${
                            isMyVote ? 'bg-emerald' : 'bg-brass'
                          }`}
                        />
                      ) : null}

                      <div className="relative space-y-3 p-4 sm:p-5">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                          {/* Left column: Rank + Copy + Attribution */}
                          <div className="flex min-w-0 flex-1 items-start gap-3.5">
                            <span
                              aria-hidden="true"
                              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums transition-colors ${
                                isMyVote
                                  ? 'border-emerald bg-emerald text-paper'
                                  : isLeading
                                    ? 'border-brass/50 bg-brass-soft text-brass-ink'
                                    : 'border-line bg-ivory text-muted'
                              }`}
                            >
                              {isMyVote ? (
                                <CheckIcon size={15} strokeWidth={2.2} />
                              ) : isLeading ? (
                                <SparkIcon size={14} />
                              ) : (
                                toBengaliDigits(index + 1)
                              )}
                            </span>

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="font-bn-display text-lg font-semibold leading-snug text-ink sm:text-[1.25rem]">
                                  {primaryTitle}
                                </h4>

                                {isLeading ? (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-brass/40 bg-brass-soft px-2 py-0.5 text-[11px] font-semibold tracking-wide text-brass-ink">
                                    {isTiedLeader ? 'সমান ভোট' : 'শীর্ষে'}
                                  </span>
                                ) : null}

                                {isMyVote ? (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald/30 bg-emerald-soft px-2 py-0.5 text-[11px] font-semibold tracking-wide text-emerald">
                                    আপনার ভোট
                                  </span>
                                ) : null}
                              </div>

                              {secondaryLabel ? (
                                <p className="text-sm font-medium text-emerald">{secondaryLabel}</p>
                              ) : null}

                              {option.location.trim().length > 0 ? (
                                <p className="inline-flex items-center gap-1 text-xs font-medium text-muted">
                                  <MapPinIcon size={13} className="shrink-0 text-brass-ink" />
                                  <span>{option.location}</span>
                                </p>
                              ) : null}

                              {option.subtitle.trim().length > 0 ? (
                                <p className="text-sm leading-relaxed text-muted">
                                  {option.subtitle}
                                </p>
                              ) : null}

                              <p className="pt-0.5 text-xs text-muted">
                                প্রস্তাবক:{' '}
                                <span className="font-medium text-ink">{option.createdByName}</span>
                                {' · '}
                                <span className="tabular-nums">
                                  ব্যাচ {toBengaliDigits(option.createdByBatch)}
                                </span>
                              </p>
                            </div>
                          </div>

                          {/* Right column: Vote count/share + action button */}
                          <div className="flex items-center justify-between gap-4 border-t border-line/70 pt-3 sm:shrink-0 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                            <div className="flex items-baseline gap-2 sm:flex-col sm:items-end sm:gap-0">
                              <span className="text-lg font-bold leading-none tabular-nums text-ink sm:text-xl">
                                {toBengaliDigits(percentage)}%
                              </span>
                              <span className="text-xs font-medium tabular-nums text-muted">
                                {toBengaliDigits(option.voteCount)}টি ভোট
                              </span>
                            </div>

                            <div className="flex flex-col items-end gap-1">
                              <button
                                type="button"
                                onClick={() => void executeVote(option.id, activeCategory)}
                                disabled={!canVoteNow}
                                aria-pressed={isMyVote}
                                aria-label={
                                  isMyVote
                                    ? `${primaryTitle} — আপনার ভোট ✓ — সরাতে ক্লিক করুন`
                                    : currentMyVoteId !== null
                                      ? `${primaryTitle}-এ ভোট পরিবর্তন করুন`
                                      : `${primaryTitle}-এ ভোট দিন`
                                }
                                className={`inline-flex min-w-[128px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed ${
                                  isMyVote
                                    ? 'border border-emerald bg-emerald text-paper hover:bg-emerald-deep disabled:opacity-60'
                                    : currentMyVoteId !== null
                                      ? 'border border-emerald/45 bg-paper text-emerald hover:border-emerald hover:bg-emerald-soft/60 disabled:border-line disabled:bg-linen/70 disabled:text-muted'
                                      : 'bg-emerald text-paper hover:bg-emerald-deep disabled:bg-linen disabled:text-muted'
                                }`}
                              >
                                {isThisPending ? (
                                  <span
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/35 border-t-current"
                                  />
                                ) : isMyVote ? (
                                  <CheckIcon size={15} strokeWidth={2.2} />
                                ) : null}
                                <span>{buttonLabel}</span>
                              </button>

                              {isMyVote && settings.votingOpen && isRegistered ? (
                                <span className="text-[11px] text-muted">সরাতে ক্লিক করুন</span>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        {/* Transparent Voter Stack & Expandable Voter Drawer */}
                        {optionVoters.length > 0 ? (
                          <div className="border-t border-line/70 pt-3">
                            <div className="flex flex-wrap items-center justify-between gap-2.5">
                              <div className="flex items-center gap-2.5">
                                <div className="flex -space-x-2">
                                  {previewVoters.map((vote) => (
                                    <VoterAvatar
                                      key={`${vote.uid}_${vote.optionId}`}
                                      photoURL={vote.voterPhotoURL}
                                      name={vote.voterName === 'প্রাক্তন ছাত্রী' ? 'প্রাক্তন শিক্ষার্থী' : vote.voterName || 'প্রাক্তন শিক্ষার্থী'}
                                      size="xs"
                                      ring
                                    />
                                  ))}
                                  {extraVoterCount > 0 ? (
                                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brass-soft text-[10px] font-bold tabular-nums text-brass-ink ring-2 ring-paper">
                                      +{toBengaliDigits(extraVoterCount)}
                                    </span>
                                  ) : null}
                                </div>
                                <span className="text-xs tabular-nums text-muted">
                                  {toBengaliDigits(optionVoters.length)} জন ভোট দিয়েছেন
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleToggleVoters(option.id)}
                                aria-expanded={isVotersExpanded}
                                aria-controls={`voters-${option.id}`}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper/90 px-3 py-1.5 text-xs font-semibold text-emerald transition-colors hover:border-emerald/45 hover:bg-emerald-soft/45 active:scale-[0.98]"
                              >
                                <UsersIcon size={13} className="shrink-0" />
                                <span>
                                  {isVotersExpanded
                                    ? 'তালিকা বন্ধ করুন'
                                    : `ভোটদাতাদের দেখুন (${toBengaliDigits(optionVoters.length)} জন)`}
                                </span>
                              </button>
                            </div>

                            {isVotersExpanded ? (
                              <div
                                id={`voters-${option.id}`}
                                className="mt-3 rounded-xl border border-line bg-ivory/95 p-3 sm:p-4"
                              >
                                <p className="mb-2.5 text-[11px] font-semibold tracking-wide text-brass-ink">
                                  স্বচ্ছ ভোটদাতাদের তালিকা · মোবাইল নম্বর ও ইমেইল সম্পূর্ণ গোপন
                                </p>
                                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                  {optionVoters.map((vote) => {
                                    const displayName =
                                      vote.voterName.trim().length > 0 && vote.voterName.trim() !== 'Alumna'
                                        ? vote.voterName.trim()
                                        : 'প্রাক্তন শিক্ষার্থী';
                                    const nick = vote.voterNickName.trim();
                                    return (
                                      <li
                                        key={`list-${vote.uid}_${vote.optionId}`}
                                        className="flex items-center gap-2.5 rounded-lg border border-line/80 bg-paper px-3 py-2"
                                      >
                                        <VoterAvatar
                                          photoURL={vote.voterPhotoURL}
                                          name={displayName}
                                          size="sm"
                                        />
                                        <div className="min-w-0 flex-1">
                                          <p className="truncate text-xs font-semibold text-ink">
                                            {displayName}
                                            {nick.length > 0 ? (
                                              <span className="font-normal text-muted"> ({nick})</span>
                                            ) : null}
                                          </p>
                                          <span className="mt-0.5 inline-block rounded-full border border-emerald/20 bg-emerald-soft/60 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-emerald">
                                            ব্যাচ {toBengaliDigits(vote.voterBatch)}
                                          </span>
                                        </div>
                                      </li>
                                    );
                                  })}
                                </ul>
                              </div>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Inline Proposal Composer */}
            <div className="pt-2">
              <ProposalComposer
                key={activeCategory}
                category={activeCategory}
                uid={uid ?? authUser?.uid ?? null}
                hasAuthUser={isSignedIn}
                studentRegistration={studentRegistration}
                voterMeta={activeVoterMeta}
                existingOptions={categoryOptions}
                existingVoteOptionId={currentMyVoteId}
                votingOpen={settings.votingOpen}
                isExpanded={expandedComposer[activeCategory]}
                onExpandedChange={(expanded) =>
                  setExpandedComposer((prev) => ({ ...prev, [activeCategory]: expanded }))
                }
                onScrollToRegister={onScrollToRegister}
                onVoteExisting={(optionId) => executeVote(optionId, activeCategory)}
                onSignInGoogle={handleGoogleSignInClick}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default VotingStudio;
