'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { UsersIcon } from '@/components/Icons';
import { BATCH_YEARS, toBengaliDigits, type PublicDirectoryEntry } from '@/types/reunion';

interface BatchRollCallProps {
  directory: PublicDirectoryEntry[];
  loading?: boolean;
  onScrollToRegister: () => void;
}

export default function BatchRollCall({
  directory,
  loading = false,
  onScrollToRegister,
}: BatchRollCallProps) {
  const [selectedBatch, setSelectedBatch] = useState<number | 'all'>('all');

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

  const filteredEntries = useMemo(() => {
    if (selectedBatch === 'all') {
      return directory;
    }
    return directory.filter((entry) => entry.batch === selectedBatch);
  }, [directory, selectedBatch]);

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
              যেকোনো ব্যাচে ট্যাপ করে আপনার সহপাঠীদের শুভেচ্ছা ও স্মৃতি দেখুন — মোবাইল নম্বর,
              ইমেইল ও ঠিকানা কখনোই এখানে দেখানো হয় না।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-1.5 font-bn text-[13px] font-medium text-ink shadow-paper">
              <UsersIcon size={15} className="text-emerald" />
              <span>
                <strong>{toBengaliDigits(directory.length)}</strong> জন নিবন্ধিত ·{' '}
                <strong>{toBengaliDigits(representedCount)}</strong>/২১ ব্যাচ
              </span>
            </div>
            {selectedBatch !== 'all' ? (
              <button
                type="button"
                onClick={() => setSelectedBatch('all')}
                className="rounded-full border border-emerald bg-emerald px-3.5 py-1.5 font-bn text-[12px] font-semibold text-paper transition-colors hover:bg-emerald-deep active:scale-[0.98]"
              >
                সকল ব্যাচ দেখুন
              </button>
            ) : null}
          </div>
        </div>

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

        {/* Filter status line */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <h3 className="font-bn text-[14px] font-semibold text-ink">
            {selectedBatch === 'all'
              ? `সকল নিবন্ধিত ছাত্রী (${toBengaliDigits(filteredEntries.length)})`
              : `দাখিল ব্যাচ ${toBengaliDigits(selectedBatch)} (${toBengaliDigits(filteredEntries.length)})`}
          </h3>
          {selectedBatch !== 'all' ? (
            <button
              type="button"
              onClick={() => setSelectedBatch('all')}
              className="font-bn text-[13px] font-semibold text-brass-ink underline underline-offset-4 transition-colors hover:text-emerald"
            >
              সকল ব্যাচ দেখুন
            </button>
          ) : (
            <span className="font-bn text-[12px] text-muted">
              পাবলিক তালিকা · নাম প্রদর্শন ঐচ্ছিক
            </span>
          )}
        </div>

        {/* Public non-PII Wall */}
        {loading ? (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2" aria-busy="true">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-32 animate-pulse rounded-lg border border-line bg-paper/70"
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
              {selectedBatch === 'all'
                ? 'প্রথম নামটি আপনারই হোক'
                : `দাখিল ${toBengaliDigits(selectedBatch)} ব্যাচ থেকে এখনো কেউ নিবন্ধন করেননি`}
            </h4>
            <p className="mt-2 max-w-md font-bn text-[15px] leading-[1.65] text-muted">
              {selectedBatch === 'all'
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
              {selectedBatch !== 'all' ? (
                <button
                  type="button"
                  onClick={() => setSelectedBatch('all')}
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
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p
                        className={`font-bn text-[16px] font-semibold leading-snug ${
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
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
