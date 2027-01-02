'use client';

import Image from 'next/image';
import {
  ArrowRightIcon,
  CalendarIcon,
  CoinIcon,
  MapPinIcon,
  ShieldIcon,
} from '@/components/Icons';
import {
  BATCH_YEARS,
  formatBdt,
  formatEventDate,
  toBengaliDigits,
  type PollCategory,
  type PollOption,
  type PublicDirectoryEntry,
  type ReunionSettings,
} from '@/types/reunion';

interface HeroSectionProps {
  directory: PublicDirectoryEntry[];
  pollOptions: PollOption[];
  settings: ReunionSettings;
  isSignedIn: boolean;
  hasRegistration: boolean;
  authLoading?: boolean;
  onPrimaryAction: () => void;
  onScrollToVote: () => void;
}

interface LeadingSnapshot {
  label: string;
  value: string;
  meta: string;
  isOfficial: boolean;
}

function getLeadingSnapshot(
  category: PollCategory,
  options: PollOption[],
  settings: ReunionSettings,
): LeadingSnapshot {
  const metaMap: Record<PollCategory, { label: string; official: string }> = {
    date: {
      label: 'পুনর্মিলনীর তারিখ',
      official: settings.officialDate.trim(),
    },
    fee: {
      label: 'রেজিস্ট্রেশন ফি',
      official: settings.officialFee.trim(),
    },
    spot: {
      label: 'পিকনিক স্পট',
      official: settings.officialSpot.trim(),
    },
  };

  const info = metaMap[category];
  if (info.official.length > 0) {
    return {
      label: info.label,
      value: info.official,
      meta: 'কমিটি কর্তৃক চূড়ান্ত',
      isOfficial: true,
    };
  }

  const active = options.filter((opt) => opt.category === category && opt.status === 'active');
  if (active.length === 0) {
    return {
      label: info.label,
      value: 'প্রথম প্রস্তাবের অপেক্ষায়',
      meta: 'প্রথম মতামতটি আপনি দিন',
      isOfficial: false,
    };
  }

  const topVotes = active.reduce((max, opt) => (opt.voteCount > max ? opt.voteCount : max), 0);
  if (topVotes === 0) {
    const first = active[0];
    const display =
      category === 'date' && first.eventDate
        ? formatEventDate(first.eventDate, first.title)
        : category === 'fee' && first.feeAmount !== null
          ? formatBdt(first.feeAmount)
          : first.title;
    return {
      label: info.label,
      value: display,
      meta: `${toBengaliDigits(active.length)}টি প্রস্তাব · এখনো ভোট পড়েনি`,
      isOfficial: false,
    };
  }

  const leaders = active.filter((opt) => opt.voteCount === topVotes);
  if (leaders.length > 1) {
    return {
      label: info.label,
      value: `সমান ভোট (${toBengaliDigits(leaders.length)}টি অপশন)`,
      meta: `প্রতিটিতে ${toBengaliDigits(topVotes)}টি ভোট`,
      isOfficial: false,
    };
  }

  const leader = leaders[0];
  const display =
    category === 'date' && leader.eventDate
      ? formatEventDate(leader.eventDate, leader.title)
      : category === 'fee' && leader.feeAmount !== null
        ? formatBdt(leader.feeAmount)
        : leader.title;

  return {
    label: info.label,
    value: display,
    meta: `শীর্ষে · ${toBengaliDigits(leader.voteCount)}টি ভোট`,
    isOfficial: false,
  };
}

export default function HeroSection({
  directory,
  pollOptions,
  settings,
  isSignedIn,
  hasRegistration,
  authLoading = false,
  onPrimaryAction,
  onScrollToVote,
}: HeroSectionProps) {
  const registeredCount = directory.length;
  const batchesRepresented = new Set(directory.map((entry) => entry.batch)).size;
  const totalBatches = BATCH_YEARS.length;
  const totalVotes = pollOptions
    .filter((opt) => opt.status === 'active')
    .reduce((sum, opt) => sum + opt.voteCount, 0);

  const hasOfficialAnnouncement =
    settings.officialDate.trim().length > 0 ||
    settings.officialFee.trim().length > 0 ||
    settings.officialSpot.trim().length > 0 ||
    settings.announcement.trim().length > 0;

  const dateSnap = getLeadingSnapshot('date', pollOptions, settings);
  const feeSnap = getLeadingSnapshot('fee', pollOptions, settings);
  const spotSnap = getLeadingSnapshot('spot', pollOptions, settings);

  const snapshots: Array<{ key: PollCategory; snap: LeadingSnapshot; icon: React.ReactNode }> = [
    { key: 'date', snap: dateSnap, icon: <CalendarIcon size={16} className="text-brass-ink" /> },
    { key: 'fee', snap: feeSnap, icon: <CoinIcon size={16} className="text-brass-ink" /> },
    { key: 'spot', snap: spotSnap, icon: <MapPinIcon size={16} className="text-brass-ink" /> },
  ];

  const primaryLabel = hasRegistration
    ? 'আমার ডিজিটাল পাস দেখুন'
    : isSignedIn
      ? 'রেজিস্ট্রেশন সম্পন্ন করুন'
      : authLoading
        ? 'Google সংযোগ হচ্ছে...'
        : 'Google দিয়ে লগইন ও রেজিস্ট্রেশন';

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative overflow-x-clip border-b border-line/80"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-brass-soft/80 blur-3xl"
      />

      <div className="relative mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8 lg:py-20">
        {/* Left editorial column (7/12) */}
        <div className="min-w-0 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-paper p-1.5 ring-1 ring-brass/70 shadow-paper sm:h-14 sm:w-14">
              <Image
                src="/images/brgm-logo.png"
                alt="বেগম রোকেয়া গার্লস মাদ্রাসা প্রতীক"
                width={56}
                height={56}
                priority
                className="h-full w-full object-contain"
              />
            </span>
            <div className="inline-flex items-center gap-2 rounded-full border border-brass/35 bg-brass-soft px-3.5 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-brass" aria-hidden="true" />
              <span className="font-bn text-[12px] font-semibold tracking-[0.04em] text-brass-ink">
                পুনর্মিলনী আয়োজন · দাখিল ২০০৭–২০২৭
              </span>
            </div>
          </div>

          <h1
            id="hero-heading"
            className="mt-5 font-bn-display text-[38px] sm:text-[52px] lg:text-[60px] font-bold leading-[1.16] tracking-[-0.015em] text-emerald [text-wrap:balance]"
          >
            একুশটি ব্যাচ, এক প্রাঙ্গণে{' '}
            <span className="block font-bn-display font-semibold italic text-brass-ink sm:inline">
              স্মৃতির মিলনমেলা
            </span>
          </h1>

          <p className="mt-4 max-w-xl font-bn text-[16px] sm:text-[17px] leading-[1.75] text-ink/90">
            দাখিল ২০০৭ থেকে ২০২৭ — দুই দশকের সকল প্রাক্তন ও বর্তমান শিক্ষার্থীদের একই মঞ্চে
            একত্রিত হওয়ার আন্তরিক আহ্বান। নিজের ডিজিটাল পাস সংগ্রহ করুন এবং স্বচ্ছ ভোটিংয়ে
            তারিখ, ফি ও স্থান নির্ধারণ করুন।
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3.5">
            <button
              type="button"
              disabled={authLoading && !isSignedIn && !hasRegistration}
              onClick={onPrimaryAction}
              className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-md bg-emerald px-6 py-3 font-bn text-[15px] font-semibold text-paper shadow-paper transition-all hover:bg-emerald-deep disabled:opacity-70 active:scale-[0.98]"
            >
              <span>{primaryLabel}</span>
              <ArrowRightIcon size={17} />
            </button>

            <button
              type="button"
              onClick={onScrollToVote}
              className="group inline-flex min-h-[44px] items-center gap-1.5 border-b border-brass/70 pb-0.5 font-bn text-[15px] font-semibold text-emerald transition-colors hover:border-emerald hover:text-brass-ink active:scale-[0.98]"
            >
              <span>চলমান ভোট দেখুন</span>
              <ArrowRightIcon
                size={15}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </button>
          </div>

          <p className="mt-5 inline-flex items-start gap-2 font-bn text-[13px] leading-[1.55] text-muted">
            <ShieldIcon size={16} className="mt-0.5 shrink-0 text-success" />
            <span>
              সবার তালিকা ও ভোট স্বচ্ছভাবে দৃশ্যমান — শুধুমাত্র আপনার মোবাইল নম্বর ও ইমেইল
              সম্পূর্ণ গোপন রাখা হয়।
            </span>
          </p>

          {/* Official Confirmed Reunion Banner (Admin-published) */}
          {hasOfficialAnnouncement ? (
            <aside
              aria-label="চূড়ান্ত পুনর্মিলনীর ঘোষণা"
              className="mt-8 rounded-lg border border-brass/50 bg-paper p-4 sm:p-5 shadow-paper"
            >
              <div className="flex items-center gap-2.5 font-bn text-[12px] font-semibold tracking-[0.04em] text-brass-ink">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-ivory p-0.5 ring-1 ring-brass/50">
                  <Image
                    src="/images/brgm-logo.png"
                    alt=""
                    width={24}
                    height={24}
                    className="h-full w-full object-contain"
                  />
                </span>
                <span>চূড়ান্ত পুনর্মিলনীর ঘোষণা</span>
              </div>
              {settings.announcement.trim().length > 0 ? (
                <p className="mt-2 font-bn text-[15px] leading-[1.65] text-ink">
                  {settings.announcement}
                </p>
              ) : null}
              {settings.officialDate.trim().length > 0 ||
              settings.officialFee.trim().length > 0 ||
              settings.officialSpot.trim().length > 0 ? (
                <dl className="mt-3 grid grid-cols-1 gap-2 border-t border-line/80 pt-3 sm:grid-cols-3">
                  {settings.officialDate.trim().length > 0 ? (
                    <div>
                      <dt className="font-bn text-[11px] font-semibold text-muted">তারিখ</dt>
                      <dd className="mt-0.5 font-bn text-[14px] font-semibold text-emerald">
                        {settings.officialDate}
                      </dd>
                    </div>
                  ) : null}
                  {settings.officialFee.trim().length > 0 ? (
                    <div>
                      <dt className="font-bn text-[11px] font-semibold text-muted">চাঁদা / ফি</dt>
                      <dd className="mt-0.5 font-bn text-[14px] font-semibold text-emerald">
                        {settings.officialFee}
                      </dd>
                    </div>
                  ) : null}
                  {settings.officialSpot.trim().length > 0 ? (
                    <div>
                      <dt className="font-bn text-[11px] font-semibold text-muted">স্থান</dt>
                      <dd className="mt-0.5 font-bn text-[14px] font-semibold text-emerald">
                        {settings.officialSpot}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}
            </aside>
          ) : null}
        </div>

        {/* Right archival column (5/12) — Live Reunion Ledger */}
        <div className="min-w-0 lg:col-span-5">
          <div className="overflow-hidden rounded-xl border border-line bg-paper shadow-card">
            <div className="bg-emerald px-5 py-4 text-paper sm:px-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-bn text-[11px] font-semibold tracking-[0.06em] text-[#E6C98C]">
                    তাৎক্ষণিক হিসাব
                  </p>
                  <p className="mt-0.5 font-bn-display text-[22px] font-semibold leading-tight text-paper">
                    লাইভ পুনর্মিলনী খতিয়ান
                  </p>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-paper p-1 ring-1 ring-[#E6C98C]/80">
                  <Image
                    src="/images/brgm-logo.png"
                    alt="মাদ্রাসা সিল"
                    width={44}
                    height={44}
                    className="h-full w-full object-contain"
                  />
                </span>
              </div>
              <div className="mt-3 flex flex-col gap-[3px]" aria-hidden="true">
                <span className="block h-px w-full bg-[#D8B474]/80" />
                <span className="block h-px w-full bg-[#D8B474]/40" />
              </div>
            </div>

            <div className="grid grid-cols-3 divide-x divide-line border-b border-line bg-linen/45">
              <div className="px-2.5 py-4 text-center sm:px-4">
                <p className="font-bn-display text-[28px] sm:text-[32px] font-bold leading-none text-emerald tabular-nums">
                  {toBengaliDigits(registeredCount)}
                </p>
                <p className="mt-1.5 font-bn text-[11px] font-medium leading-tight text-muted">
                  মোট নিবন্ধিত শিক্ষার্থী
                </p>
              </div>
              <div className="px-2.5 py-4 text-center sm:px-4">
                <p className="font-bn-display text-[28px] sm:text-[32px] font-bold leading-none text-emerald tabular-nums">
                  {toBengaliDigits(batchesRepresented)}
                  <span className="text-[16px] font-medium text-muted">
                    /{toBengaliDigits(totalBatches)}
                  </span>
                </p>
                <p className="mt-1.5 font-bn text-[11px] font-medium leading-tight text-muted">
                  অংশগ্রহণকারী ব্যাচ
                </p>
              </div>
              <div className="px-2.5 py-4 text-center sm:px-4">
                <p className="font-bn-display text-[28px] sm:text-[32px] font-bold leading-none text-emerald tabular-nums">
                  {toBengaliDigits(totalVotes)}
                </p>
                <p className="mt-1.5 font-bn text-[11px] font-medium leading-tight text-muted">
                  মোট প্রদত্ত ভোট
                </p>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bn text-[12px] font-semibold tracking-[0.04em] text-muted">
                  #১ এগিয়ে থাকা মতামত
                </h2>
                <span className="inline-flex items-center gap-1.5 font-bn text-[11px] font-semibold text-success">
                  <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
                  {settings.votingOpen ? 'ভোট চলছে' : 'ভোট বন্ধ'}
                </span>
              </div>

              <ul className="mt-3 divide-y divide-line/80">
                {snapshots.map(({ key, snap, icon }) => (
                  <li key={key}>
                    <a
                      href="#vote"
                      onClick={(event) => {
                        event.preventDefault();
                        onScrollToVote();
                      }}
                      className="group -mx-2 flex items-start gap-3 rounded-md px-2 py-3 transition-colors hover:bg-ivory/70"
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-brass-soft">
                        {icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bn text-[11px] font-semibold text-muted">
                            {snap.label}
                          </span>
                          {snap.isOfficial ? (
                            <span className="rounded-full bg-emerald-soft px-2 py-0.5 font-bn text-[10px] font-semibold text-emerald">
                              চূড়ান্ত
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate font-bn text-[14px] font-semibold text-ink group-hover:text-emerald">
                          {snap.value}
                        </p>
                        <p className="font-bn text-[11px] text-brass-ink">{snap.meta}</p>
                      </div>
                    </a>
                  </li>
                ))}
              </ul>

              <div className="mt-3 border-t border-line pt-3.5 text-center">
                <a
                  href="#vote"
                  onClick={(event) => {
                    event.preventDefault();
                    onScrollToVote();
                  }}
                  className="inline-flex items-center gap-1.5 font-bn text-[13px] font-semibold text-emerald transition-colors hover:text-brass-ink"
                >
                  <span>বিস্তারিত ভোট ও ভোটার তালিকা দেখুন</span>
                  <ArrowRightIcon size={14} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
