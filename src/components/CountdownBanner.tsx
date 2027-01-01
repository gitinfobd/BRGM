'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarIcon, ClockIcon } from '@/components/Icons';
import {
  formatEventDate,
  toBengaliDigits,
  type PollOption,
  type ReunionSettings,
} from '@/types/reunion';

interface CountdownBannerProps {
  settings: ReunionSettings;
  pollOptions: PollOption[];
  onScrollToVote: () => void;
}

interface TargetDateInfo {
  iso: string;
  label: string;
  subLabel: string;
  isOfficial: boolean;
}

function getTargetDateInfo(
  settings: ReunionSettings,
  pollOptions: PollOption[],
): TargetDateInfo | null {
  const officialIso = settings.officialEventDateIso.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(officialIso)) {
    return {
      iso: officialIso,
      label: 'চূড়ান্ত পুনর্মিলনীর কাউন্টডাউন',
      subLabel:
        settings.officialDate.trim().length > 0
          ? settings.officialDate.trim()
          : formatEventDate(officialIso),
      isOfficial: true,
    };
  }

  const activeDates = pollOptions.filter(
    (opt) =>
      opt.category === 'date' &&
      opt.status === 'active' &&
      /^\d{4}-\d{2}-\d{2}$/.test(opt.eventDate.trim()),
  );
  if (activeDates.length === 0) {
    return null;
  }

  const sorted = [...activeDates].sort((a, b) => {
    if (b.voteCount !== a.voteCount) {
      return b.voteCount - a.voteCount;
    }
    return a.eventDate.localeCompare(b.eventDate);
  });
  const top = sorted[0];

  return {
    iso: top.eventDate.trim(),
    label: 'সর্বোচ্চ ভোটপ্রাপ্ত সম্ভাব্য তারিখ অনুযায়ী',
    subLabel: `${formatEventDate(top.eventDate, top.title)}${
      top.voteCount > 0 ? ` · ${toBengaliDigits(top.voteCount)}টি ভোট` : ''
    }`,
    isOfficial: false,
  };
}

function computeRemaining(isoDate: string, nowMs: number | null) {
  if (nowMs === null) {
    return null;
  }
  // Morning 9:00 AM Bangladesh Standard Time (UTC+6) = 03:00:00Z
  const targetMs = Date.parse(`${isoDate}T03:00:00Z`);
  if (Number.isNaN(targetMs)) {
    return null;
  }
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return { passed: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { passed: false, days, hours, minutes, seconds };
}

export default function CountdownBanner({
  settings,
  pollOptions,
  onScrollToVote,
}: CountdownBannerProps) {
  const [nowMs, setNowMs] = useState<number | null>(null);

  const target = useMemo(
    () => getTargetDateInfo(settings, pollOptions),
    [pollOptions, settings],
  );

  useEffect(() => {
    if (!target) {
      return;
    }
    const tick = () => setNowMs(Date.now());
    const initTimer = window.setTimeout(tick, 0);
    const intervalId = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(intervalId);
    };
  }, [target]);

  const remaining = useMemo(
    () => (target ? computeRemaining(target.iso, nowMs) : null),
    [nowMs, target],
  );

  const units = [
    {
      label: 'দিন',
      value:
        remaining && !remaining.passed
          ? toBengaliDigits(String(remaining.days).padStart(2, '0'))
          : '—',
    },
    {
      label: 'ঘণ্টা',
      value:
        remaining && !remaining.passed
          ? toBengaliDigits(String(remaining.hours).padStart(2, '0'))
          : '—',
    },
    {
      label: 'মিনিট',
      value:
        remaining && !remaining.passed
          ? toBengaliDigits(String(remaining.minutes).padStart(2, '0'))
          : '—',
    },
    {
      label: 'সেকেন্ড',
      value:
        remaining && !remaining.passed
          ? toBengaliDigits(String(remaining.seconds).padStart(2, '0'))
          : '—',
    },
  ];

  return (
    <section
      aria-label="পুনর্মিলনীর কাউন্টডাউন"
      className="border-b border-brass/40 bg-emerald text-paper"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 font-bn text-[12px] font-semibold tracking-[0.04em] text-[#F0D6A0]">
            {target?.isOfficial ? (
              <CalendarIcon size={15} className="shrink-0 text-[#F0D6A0]" />
            ) : (
              <ClockIcon size={15} className="shrink-0 text-[#F0D6A0]" />
            )}
            <span>
              {target ? target.label : 'পুনর্মিলনীর তারিখ নির্ধারিত হচ্ছে'}
            </span>
          </div>
          <p className="mt-1 font-bn-display text-[20px] sm:text-[23px] font-semibold leading-snug text-paper">
            {target
              ? remaining?.passed
                ? 'প্রতীক্ষার অবসান — পুনর্মিলনীর দিন এসে গেছে!'
                : target.subLabel
              : 'তারিখ চূড়ান্ত করতে আপনার ভোট দিন অথবা নতুন তারিখের প্রস্তাব করুন'}
          </p>
        </div>

        {target && !remaining?.passed ? (
          <div className="grid grid-cols-4 gap-2 sm:gap-3 lg:shrink-0">
            {units.map((unit) => (
              <div
                key={unit.label}
                className="flex min-w-[66px] sm:min-w-[78px] flex-col items-center justify-center rounded-lg border border-[#E6C98C]/40 bg-emerald-deep/75 px-2.5 py-2.5 text-center"
              >
                <span className="font-bn-display text-[24px] sm:text-[28px] font-bold leading-none text-[#F5E3BC] tabular-nums">
                  {unit.value}
                </span>
                <span className="mt-1 font-bn text-[11px] font-medium text-paper/80">
                  {unit.label}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={onScrollToVote}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center self-start rounded-md border border-[#E6C98C]/65 bg-paper/10 px-4 py-2 font-bn text-[13px] font-semibold text-[#F5E3BC] transition-colors hover:bg-paper/20 active:scale-[0.98] lg:self-auto"
          >
            তারিখ ভোটে অংশ নিন
          </button>
        )}
      </div>
    </section>
  );
}
