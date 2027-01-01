'use client';

import {
  CalendarIcon,
  CoinIcon,
  MapPinIcon,
  ShieldIcon,
} from '@/components/Icons';
import {
  formatBdt,
  formatEventDate,
  POLL_CATEGORIES,
  toBengaliDigits,
  type PollCategory,
  type PollOption,
  type ReunionSettings,
} from '@/types/reunion';

export interface ConsensusBarProps {
  options: PollOption[];
  settings: ReunionSettings;
  activeCategory: PollCategory;
  onSelectCategory: (category: PollCategory) => void;
  loading?: boolean;
}

interface CategoryMeta {
  label: string;
  officialKey: 'officialDate' | 'officialFee' | 'officialSpot';
}

const CATEGORY_META: Record<PollCategory, CategoryMeta> = {
  date: {
    label: 'পুনর্মিলনীর তারিখ',
    officialKey: 'officialDate',
  },
  fee: {
    label: 'রেজিস্ট্রেশন ফি (চাঁদা)',
    officialKey: 'officialFee',
  },
  spot: {
    label: 'পিকনিক স্পট',
    officialKey: 'officialSpot',
  },
};

function CategoryGlyph({ category }: { category: PollCategory }) {
  if (category === 'date') {
    return <CalendarIcon size={16} className="shrink-0" />;
  }
  if (category === 'fee') {
    return <CoinIcon size={16} className="shrink-0" />;
  }
  return <MapPinIcon size={16} className="shrink-0" />;
}

function getOptionHeadline(option: PollOption): string {
  if (option.category === 'date' && option.eventDate.trim().length > 0) {
    return formatEventDate(option.eventDate, option.title);
  }
  if (option.category === 'fee' && option.feeAmount !== null) {
    return formatBdt(option.feeAmount);
  }
  return option.title;
}

export function ConsensusBar({
  options,
  settings,
  activeCategory,
  onSelectCategory,
  loading = false,
}: ConsensusBarProps) {
  const activeOptions = options.filter((opt) => opt.status === 'active');

  return (
    <div
      className="overflow-hidden rounded-2xl border border-line bg-paper shadow-paper"
      aria-label="তিনটি বিভাগের বর্তমান মতামতের সারসংক্ষেপ"
    >
      <div className="grid grid-cols-1 divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
        {POLL_CATEGORIES.map((category) => {
          const meta = CATEGORY_META[category];
          const isSelected = activeCategory === category;
          const catOptions = activeOptions.filter((opt) => opt.category === category);
          const totalVotes = catOptions.reduce((sum, opt) => sum + opt.voteCount, 0);
          const maxVotes = catOptions.reduce((max, opt) => (opt.voteCount > max ? opt.voteCount : max), 0);
          const leaders = maxVotes > 0 ? catOptions.filter((opt) => opt.voteCount === maxVotes) : [];
          const officialValue = settings[meta.officialKey].trim();
          const hasOfficial = officialValue.length > 0;
          const sharePct =
            !hasOfficial && leaders.length === 1 && totalVotes > 0
              ? Math.round((maxVotes / totalVotes) * 100)
              : 0;
          const barScale = hasOfficial
            ? 1
            : totalVotes > 0 && maxVotes > 0
              ? Math.min(1, maxVotes / totalVotes)
              : 0;

          let statusLabel = 'চলমান';
          let statusClass = 'border-line bg-linen/70 text-muted';
          let headline = 'প্রথম প্রস্তাবের অপেক্ষায়';
          let headlineMuted = true;
          let detail = 'এখনো কোনো অপশন যোগ হয়নি';

          if (hasOfficial) {
            statusLabel = 'চূড়ান্ত';
            statusClass = 'border-brass/40 bg-brass-soft text-brass-ink';
            headline = officialValue;
            headlineMuted = false;
            detail =
              totalVotes > 0
                ? `কমিটি নিশ্চিত · মোট ${toBengaliDigits(totalVotes)}টি ভোট`
                : 'কমিটি কর্তৃক চূড়ান্ত';
          } else if (catOptions.length === 0) {
            statusLabel = 'প্রস্তাব নেই';
            headline = 'প্রথম প্রস্তাবের অপেক্ষায়';
            headlineMuted = true;
            detail = 'প্রথম অপশনটি আপনিই যোগ করুন';
          } else if (totalVotes === 0) {
            statusLabel = 'উন্মুক্ত';
            headline = 'প্রথম ভোটের অপেক্ষায়';
            headlineMuted = true;
            detail = `${toBengaliDigits(catOptions.length)}টি অপশন প্রস্তুত`;
          } else if (leaders.length > 1) {
            statusLabel = 'সমান ভোট';
            statusClass = 'border-brass/40 bg-brass-soft text-brass-ink';
            headline = `সমান ভোট · প্রত্যেকে ${toBengaliDigits(maxVotes)}টি`;
            headlineMuted = false;
            detail = `${toBengaliDigits(leaders.length)}টি অপশন সমান (মোট ${toBengaliDigits(totalVotes)}টি)`;
          } else if (leaders.length === 1) {
            statusLabel = 'শীর্ষে';
            statusClass = 'border-emerald/25 bg-emerald-soft text-emerald';
            headline = getOptionHeadline(leaders[0]);
            headlineMuted = false;
            detail = `${toBengaliDigits(maxVotes)}টি ভোট · ${toBengaliDigits(sharePct)}% (${toBengaliDigits(totalVotes)}টির মধ্যে)`;
          }

          return (
            <button
              key={category}
              type="button"
              onClick={() => onSelectCategory(category)}
              aria-pressed={isSelected}
              className={`group relative flex flex-col justify-between gap-3 p-5 text-left transition-colors duration-200 active:scale-[0.99] sm:p-6 ${
                isSelected
                  ? 'bg-emerald-soft/35'
                  : 'bg-paper hover:bg-linen/50'
              }`}
            >
              {/* Active hairline accent */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-0 h-[3px] origin-left transition-transform duration-300 ${
                  hasOfficial ? 'bg-brass' : 'bg-emerald'
                } ${isSelected ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-50'}`}
              />

              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                      isSelected
                        ? 'border-emerald/25 bg-emerald text-paper'
                        : 'border-line bg-ivory text-emerald'
                    }`}
                  >
                    <CategoryGlyph category={category} />
                  </span>
                  <span className="text-sm font-semibold leading-snug text-ink">
                    {meta.label}
                  </span>
                </div>

                {loading ? (
                  <span className="h-5 w-16 animate-pulse rounded-full bg-linen" />
                ) : (
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${statusClass}`}
                  >
                    {hasOfficial ? <ShieldIcon size={11} /> : null}
                    {statusLabel}
                  </span>
                )}
              </div>

              {loading ? (
                <div className="space-y-2 py-1">
                  <div className="h-5 w-3/4 animate-pulse rounded bg-linen" />
                  <div className="h-3.5 w-1/2 animate-pulse rounded bg-linen/80" />
                </div>
              ) : (
                <div className="min-w-0 space-y-2">
                  <p
                    className={`font-bn-display line-clamp-2 text-[1.08rem] font-semibold leading-snug sm:text-[1.15rem] ${
                      headlineMuted ? 'text-muted' : 'text-ink'
                    }`}
                  >
                    {headline}
                  </p>

                  <div className="space-y-1.5">
                    <div className="h-1 w-full overflow-hidden rounded-full bg-line/75">
                      <div
                        className={`h-full origin-left rounded-full transition-transform duration-500 ease-out ${
                          hasOfficial ? 'bg-brass' : 'bg-emerald'
                        }`}
                        style={{ transform: `scaleX(${barScale})` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted">
                      <span className="tabular-nums">{detail}</span>
                      <span
                        className={`shrink-0 font-semibold transition-colors ${
                          isSelected
                            ? 'text-emerald'
                            : 'text-muted group-hover:text-emerald'
                        }`}
                      >
                        {isSelected ? 'দেখছেন' : 'দেখুন →'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
