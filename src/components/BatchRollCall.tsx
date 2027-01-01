'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import {
  LockIcon,
  MapPinIcon,
  SearchIcon,
  ShareIcon,
  UsersIcon,
} from '@/components/Icons';
import {
  BATCH_YEARS,
  sanitizeHttpsUrl,
  toBengaliDigits,
  type PublicDirectoryEntry,
} from '@/types/reunion';

interface BatchRollCallProps {
  directory: PublicDirectoryEntry[];
  loading?: boolean;
  onScrollToRegister: () => void;
}

function AlumnaAvatar({
  photoURL,
  name,
  isPrivate,
}: {
  photoURL: string;
  name: string;
  isPrivate: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const safePhoto = !isPrivate ? sanitizeHttpsUrl(photoURL) : '';
  const initial = isPrivate ? 'প্র' : (name.trim().charAt(0) || 'ছ').toUpperCase();

  if (safePhoto && !failed) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={safePhoto}
        alt=""
        width={42}
        height={42}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-10 w-10 shrink-0 rounded-full border border-brass/50 object-cover"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-brass/45 bg-emerald-soft font-bn text-[15px] font-bold text-emerald"
    >
      {initial}
    </span>
  );
}

export default function BatchRollCall({
  directory,
  loading = false,
  onScrollToRegister,
}: BatchRollCallProps) {
  const [selectedBatch, setSelectedBatch] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const countsByBatch = useMemo(() => {
    const map = new Map<number, number>();
    for (const year of BATCH_YEARS) {
      map.set(year, 0);
    }
    for (const entry of directory) {
      map.set(entry.batch, (map.get(entry.batch) ?? 0) + 1);
    }
    return map;
  }, [directory]);

  const representedCount = useMemo(() => {
    let count = 0;
    for (const year of BATCH_YEARS) {
      if ((countsByBatch.get(year) ?? 0) > 0) {
        count += 1;
      }
    }
    return count;
  }, [countsByBatch]);

  const topBatches = useMemo(() => {
    const rows = BATCH_YEARS.map((year) => ({
      year,
      count: countsByBatch.get(year) ?? 0,
    })).filter((row) => row.count > 0);
    rows.sort((a, b) => {
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      return a.year - b.year;
    });
    return rows.slice(0, 5);
  }, [countsByBatch]);

  const topMaxCount = topBatches.length > 0 ? topBatches[0].count : 1;

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directory.filter((entry) => {
      if (selectedBatch !== 'all' && entry.batch !== selectedBatch) {
        return false;
      }
      if (q.length === 0) {
        return true;
      }
      const haystack = [
        entry.displayName,
        entry.nickName,
        entry.registrationCode,
        entry.presentArea,
        entry.occupation,
        entry.culturalInterest,
        String(entry.batch),
        toBengaliDigits(entry.batch),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [directory, searchQuery, selectedBatch]);

  const whatsappInviteUrl = useMemo(() => {
    const batchText =
      selectedBatch === 'all'
        ? 'বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনী (দাখিল ২০০৭–২০২৭)-এ যুক্ত হও!'
        : `দাখিল ব্যাচ ${selectedBatch}-এর সব বান্ধবী, বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনীতে যুক্ত হও!`;
    return `https://wa.me/?text=${encodeURIComponent(`${batchText} রেজিস্ট্রেশন ও লাইভ ভোট: https://brgm.vercel.app`)}`;
  }, [selectedBatch]);

  return (
    <section
      id="batches"
      aria-labelledby="batch-roll-heading"
      className="scroll-mt-24 border-t border-line/80 bg-linen/50 py-14 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="font-bn text-[12px] font-semibold tracking-[0.06em] text-brass-ink">
              ২১টি ব্যাচের তালিকা · দাখিল ২০০৭–২০২৭
            </p>
            <h2
              id="batch-roll-heading"
              className="mt-2 font-bn-display text-[30px] sm:text-[40px] font-bold leading-[1.15] text-emerald [text-wrap:balance]"
            >
              প্রাক্তন ছাত্রী ও স্মৃতিকথা ওয়াল
            </h2>
            <p className="mt-2 font-bn text-[15px] leading-[1.6] text-muted">
              নাম, ডাকনাম, রেজিস্ট্রেশন কোড বা এলাকা দিয়ে সহপাঠীদের খুঁজুন — সবার তথ্য
              স্বচ্ছভাবে দৃশ্যমান, কেবল মোবাইল নম্বর ও ইমেইল সম্পূর্ণ গোপন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-1.5 font-bn text-[13px] font-medium text-ink shadow-paper">
              <UsersIcon size={15} className="text-emerald" />
              <span>
                <strong>{toBengaliDigits(directory.length)}</strong> জন নিবন্ধিত ·{' '}
                <strong>{toBengaliDigits(representedCount)}</strong>/২১ ব্যাচ
              </span>
            </div>
            <a
              href={whatsappInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-success/40 bg-emerald-soft px-3.5 py-1.5 font-bn text-[12px] font-semibold text-success transition-colors hover:bg-success hover:text-paper active:scale-[0.98]"
            >
              <ShareIcon size={14} />
              <span>
                {selectedBatch === 'all'
                  ? 'বন্ধুদের আমন্ত্রণ'
                  : `ব্যাচ ${selectedBatch}-কে আমন্ত্রণ`}
              </span>
            </a>
          </div>
        </div>

        {/* Top 5 Active Batches Leaderboard */}
        {topBatches.length > 0 ? (
          <div className="mt-8 rounded-xl border border-line bg-paper p-5 shadow-paper sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bn-display text-[20px] font-bold text-emerald">
                সেরা ব্যাচ লিডারবোর্ড
              </h3>
              <span className="font-bn text-[12px] text-muted">
                সর্বোচ্চ অংশগ্রহণকারী শীর্ষ {toBengaliDigits(topBatches.length)}টি ব্যাচ
              </span>
            </div>

            <ol className="mt-4 space-y-3">
              {topBatches.map((item, idx) => {
                const widthPct = Math.max(8, Math.round((item.count / topMaxCount) * 100));
                const isSelected = selectedBatch === item.year;
                return (
                  <li key={item.year}>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedBatch((prev) => (prev === item.year ? 'all' : item.year))
                      }
                      className="group flex w-full items-center gap-3 rounded-md text-left transition-colors hover:bg-ivory/75 p-1 -m-1"
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-bn text-[12px] font-bold tabular-nums ${
                          idx === 0
                            ? 'bg-brass text-paper'
                            : 'bg-emerald-soft text-emerald'
                        }`}
                      >
                        {toBengaliDigits(idx + 1)}
                      </span>
                      <span className="w-20 shrink-0 font-bn text-[13px] font-semibold text-ink tabular-nums group-hover:text-emerald">
                        ব্যাচ {item.year}
                      </span>
                      <span className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-linen">
                        <span
                          className={`block h-full rounded-full transition-all duration-500 ${
                            isSelected || idx === 0 ? 'bg-emerald' : 'bg-brass/80'
                          }`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </span>
                      <span className="w-14 shrink-0 text-right font-bn text-[13px] font-semibold text-brass-ink tabular-nums">
                        {toBengaliDigits(item.count)} জন
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        ) : null}

        {/* 21 tactile archival year tiles (3x7 mobile, 7x3 desktop) */}
        <div
          role="group"
          aria-label="দাখিল ব্যাচ অনুযায়ী তালিকা ফিল্টার করুন"
          className="mt-8 grid grid-cols-3 gap-2 sm:grid-cols-7 sm:gap-2.5"
        >
          {BATCH_YEARS.map((year) => {
            const count = countsByBatch.get(year) ?? 0;
            const isSelected = selectedBatch === year;
            const hasMembers = count > 0;
            return (
              <button
                key={year}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedBatch((prev) => (prev === year ? 'all' : year))}
                className={`group relative flex min-h-[62px] flex-col items-center justify-center rounded-lg border px-2 py-2.5 text-center transition-all active:scale-[0.97] ${
                  isSelected
                    ? 'border-emerald bg-emerald text-paper shadow-paper'
                    : hasMembers
                      ? 'border-brass/55 bg-paper text-emerald shadow-paper hover:border-emerald hover:bg-emerald-soft/60'
                      : 'border-line bg-paper/75 text-muted hover:border-brass/50 hover:bg-paper hover:text-ink'
                }`}
              >
                {hasMembers && !isSelected ? (
                  <span
                    className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-brass"
                    aria-hidden="true"
                  />
                ) : null}
                <span className="font-display text-[21px] font-bold leading-none tabular-nums">
                  {year}
                </span>
                <span
                  className={`mt-1 font-bn text-[11px] font-medium ${
                    isSelected
                      ? 'text-[#F0D6A0]'
                      : hasMembers
                        ? 'text-brass-ink'
                        : 'text-muted/85'
                  }`}
                >
                  {count === 0 ? 'প্রথম হোন' : `${toBengaliDigits(count)} জন`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Smart Search & Registration Code Lookup */}
        <div className="mt-8 flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <SearchIcon
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="নাম, ডাকনাম, কোড (BRGM-...) বা এলাকা দিয়ে খুঁজুন"
              aria-label="নাম, ডাকনাম, রেজিস্ট্রেশন কোড বা এলাকা দিয়ে খুঁজুন"
              className="block min-h-[44px] w-full rounded-md border border-line bg-paper py-2 pl-10 pr-3.5 font-bn text-[14px] text-ink placeholder:text-muted/70 transition-colors focus:border-emerald"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <p className="font-bn text-[13px] font-semibold text-ink tabular-nums">
              {selectedBatch === 'all'
                ? `দেখানো হচ্ছে: ${toBengaliDigits(filteredEntries.length)} জন`
                : `ব্যাচ ${selectedBatch}: ${toBengaliDigits(filteredEntries.length)} জন`}
            </p>
            {selectedBatch !== 'all' || searchQuery.trim().length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedBatch('all');
                  setSearchQuery('');
                }}
                className="font-bn text-[13px] font-semibold text-brass-ink underline underline-offset-4 transition-colors hover:text-emerald"
              >
                ফিল্টার মুছুন
              </button>
            ) : null}
          </div>
        </div>

        {/* Transparent non-PII Alumnae Wall */}
        {loading ? (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2" aria-busy="true">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-36 animate-pulse rounded-lg border border-line bg-paper/70"
              />
            ))}
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="mt-6 flex flex-col items-center rounded-xl border border-dashed border-brass/45 bg-paper px-6 py-12 text-center shadow-paper">
            <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-ivory p-2 ring-1 ring-brass/55">
              <Image
                src="/images/brgm-logo.png"
                alt="বেগম রোকেয়া গার্লস মাদ্রাসা প্রতীক"
                width={64}
                height={64}
                className="h-full w-full object-contain"
              />
            </span>
            <h4 className="mt-4 font-bn-display text-[24px] font-semibold text-emerald">
              {searchQuery.trim().length > 0
                ? 'খুঁজে পাওয়া যায়নি'
                : selectedBatch === 'all'
                  ? 'প্রথম নামটি আপনারই হোক'
                  : `দাখিল ${toBengaliDigits(selectedBatch)} ব্যাচ থেকে এখনো কেউ নিবন্ধন করেননি`}
            </h4>
            <p className="mt-2 max-w-md font-bn text-[15px] leading-[1.65] text-muted">
              {searchQuery.trim().length > 0
                ? 'অন্য কোনো নাম, ডাকনাম, এলাকা অথবা BRGM কোড দিয়ে আবার চেষ্টা করুন।'
                : selectedBatch === 'all'
                  ? 'বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনীর তালিকায় প্রথম নিবন্ধন করুন এবং সহপাঠীদের জন্য একটি আন্তরিক সালাম রেখে যান।'
                  : `আপনার ব্যাচের সহপাঠীদের আমন্ত্রণ জানান অথবা নিজেই প্রথম নিবন্ধন করে ${toBengaliDigits(selectedBatch)} ব্যাচের প্রতিনিধিত্ব করুন।`}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onScrollToRegister}
                className="inline-flex min-h-[42px] items-center rounded-md bg-emerald px-5 py-2 font-bn text-[14px] font-semibold text-paper transition-colors hover:bg-emerald-deep active:scale-[0.98]"
              >
                রেজিস্ট্রেশন করুন ও স্মৃতি লিখুন
              </button>
              {selectedBatch !== 'all' || searchQuery.trim().length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBatch('all');
                    setSearchQuery('');
                  }}
                  className="inline-flex min-h-[42px] items-center rounded-md border border-line bg-ivory px-4 py-2 font-bn text-[14px] font-medium text-ink transition-colors hover:border-brass/60 active:scale-[0.98]"
                >
                  সকল ব্যাচ দেখুন
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <ul className="mt-6 grid grid-cols-1 items-start gap-4 md:grid-cols-2">
            {filteredEntries.map((entry) => {
              const hasMemory = entry.memoryNote.trim().length > 0;
              const normalizedDisplayName =
                entry.displayName === 'Alumna' || entry.displayName.trim().length === 0
                  ? 'প্রাক্তন ছাত্রী'
                  : entry.displayName;
              const isPrivateName = normalizedDisplayName === 'প্রাক্তন ছাত্রী';
              const cleanNick = !isPrivateName ? entry.nickName.trim() : '';

              return (
                <li
                  key={entry.uid}
                  className={`rounded-lg border bg-paper p-5 shadow-paper transition-colors hover:border-brass/60 ${
                    hasMemory ? 'border-line border-l-[3px] border-l-brass' : 'border-line'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <AlumnaAvatar
                        key={`${entry.uid}-${entry.photoURL}`}
                        photoURL={entry.photoURL}
                        name={normalizedDisplayName}
                        isPrivate={isPrivateName}
                      />
                      <div className="min-w-0">
                        <p
                          className={`break-words font-bn text-[16px] font-semibold leading-snug ${
                            isPrivateName ? 'italic text-muted' : 'text-emerald'
                          }`}
                        >
                          {normalizedDisplayName}
                          {cleanNick.length > 0 ? (
                            <span className="ml-1.5 font-normal text-brass-ink">
                              ({cleanNick})
                            </span>
                          ) : null}
                        </p>
                        {entry.occupation.trim().length > 0 ? (
                          <p className="mt-0.5 font-bn text-[13px] text-muted">
                            {entry.occupation}
                          </p>
                        ) : null}
                        {entry.presentArea.trim().length > 0 ? (
                          <p className="mt-1 inline-flex items-start gap-1 font-bn text-[12px] text-ink/80">
                            <MapPinIcon size={13} className="mt-0.5 shrink-0 text-brass-ink" />
                            <span>{entry.presentArea}</span>
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="inline-flex items-center rounded-full bg-emerald-soft px-2.5 py-0.5 font-bn text-[11px] font-semibold text-emerald tabular-nums">
                        দাখিল ব্যাচ {entry.batch}
                      </span>
                      {entry.registrationCode ? (
                        <span className="font-mono text-[10px] tracking-[0.06em] text-brass-ink tabular-nums">
                          {entry.registrationCode}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {hasMemory ? (
                    <blockquote className="mt-3.5 border-t border-line/70 pt-3 font-bn text-[15px] leading-[1.7] text-ink/90">
                      &ldquo;{entry.memoryNote}&rdquo;
                    </blockquote>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/50 pt-2.5">
                    {entry.culturalInterest.trim().length > 0 ? (
                      <span className="rounded-full border border-brass/35 bg-brass-soft px-2.5 py-0.5 font-bn text-[11px] font-semibold text-brass-ink">
                        আগ্রহ: {entry.culturalInterest}
                      </span>
                    ) : (
                      <span />
                    )}
                    <span className="inline-flex items-center gap-1 font-bn text-[11px] text-muted">
                      <LockIcon size={11} className="shrink-0" />
                      <span>মোবাইল নম্বর গোপন</span>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
