'use client';

import { useMemo, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  AlertIcon,
  CalendarIcon,
  CheckIcon,
  CloseIcon,
  CoinIcon,
  MapPinIcon,
  PlusIcon,
} from '@/components/Icons';
import { formatFirebaseError, proposePollOption } from '@/lib/firestore';
import {
  formatBdt,
  formatEventDate,
  normalizeOptionKey,
  toBengaliDigits,
  type CastVoteVoterMeta,
  type PollCategory,
  type PollOption,
  type StudentRegistration,
} from '@/types/reunion';

export interface ProposalComposerProps {
  category: PollCategory;
  uid: string | null;
  hasAuthUser?: boolean;
  studentRegistration: StudentRegistration | null;
  voterMeta?: CastVoteVoterMeta;
  existingOptions: PollOption[];
  existingVoteOptionId: string | null;
  votingOpen: boolean;
  isExpanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onScrollToRegister: () => void;
  onVoteExisting: (optionId: string) => Promise<boolean>;
  onSignInGoogle?: () => Promise<void>;
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const MIN_EVENT_DATE = '2027-01-01';
const MAX_EVENT_DATE = '2028-12-31';
const MAX_FEE_BDT = 50000;

const FEE_QUICK_CHIPS: readonly { amount: number; label: string; note: string }[] = [
  {
    amount: 0,
    label: 'ফ্রি / ৳০ (স্পন্সরড)',
    note: 'সবার অংশগ্রহণের জন্য স্বেচ্ছা ব্যাচ স্পন্সরশিপ',
  },
  {
    amount: 500,
    label: '৳৫০০',
    note: 'নাস্তা, দুপুরের খাবার ও ভেন্যু ব্যবস্থা',
  },
  {
    amount: 800,
    label: '৳৮০০',
    note: 'সারাদিনের খাবার, নাস্তা ও গ্রুপ ফটোগ্রাফি',
  },
  {
    amount: 1000,
    label: '৳১,০০০',
    note: 'খাবার, স্মরণিকা ও গ্রুপ ফটো',
  },
  {
    amount: 1500,
    label: '৳১,৫০০',
    note: 'পূর্ণ আপ্যায়ন, উপহার বক্স ও সাংস্কৃতিক আয়োজন',
  },
];

const CATEGORY_COPY: Record<
  PollCategory,
  { buttonLabel: string; heading: string; subtext: string }
> = {
  date: {
    buttonLabel: 'নতুন তারিখ প্রস্তাব করুন',
    heading: 'নতুন তারিখ প্রস্তাব করুন',
    subtext: 'পুনর্মিলনীর জন্য আপনার সুবিধাজনক একটি সম্ভাব্য তারিখ যোগ করুন',
  },
  fee: {
    buttonLabel: 'নতুন চাঁদা / ফি প্রস্তাব করুন',
    heading: 'নতুন চাঁদা বা ফি প্রস্তাব করুন',
    subtext: 'প্রত্যেক প্রাক্তন শিক্ষার্থীর জন্য সামঞ্জস্যপূর্ণ চাঁদার পরিমাণ লিখুন',
  },
  spot: {
    buttonLabel: 'নতুন পিকনিক স্পট প্রস্তাব করুন',
    heading: 'নতুন পিকনিক স্পট প্রস্তাব করুন',
    subtext: 'আপনার পছন্দের ভেন্যু বা পিকনিক স্পটের তথ্য যোগ করুন',
  },
};

function parseBdtDigits(raw: string): number | null {
  let ascii = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    const bnIndex = BN_DIGITS.indexOf(ch);
    ascii += bnIndex >= 0 ? String(bnIndex) : ch;
  }
  const cleaned = ascii.replace(/[,\s৳]/g, '').trim();
  if (cleaned.length === 0) {
    return null;
  }
  if (!/^\d+$/.test(cleaned)) {
    return Number.NaN;
  }
  return Number.parseInt(cleaned, 10);
}

function getUpcomingFridays(): { iso: string; shortLabel: string }[] {
  const minMs = Date.UTC(2027, 0, 1);
  const maxMs = Date.UTC(2028, 11, 31);
  const now = new Date();
  const baseMs = Math.max(
    minMs,
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  );
  const cursor = new Date(baseMs);
  const day = cursor.getUTCDay();
  const daysUntilFriday = (5 - day + 7) % 7;
  cursor.setUTCDate(cursor.getUTCDate() + (daysUntilFriday === 0 ? 7 : daysUntilFriday));

  const results: { iso: string; shortLabel: string }[] = [];
  for (let i = 0; i < 4; i += 1) {
    if (cursor.getTime() > maxMs) {
      break;
    }
    const iso = cursor.toISOString().slice(0, 10);
    const shortLabel = cursor.toLocaleDateString('bn-BD', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });
    results.push({ iso, shortLabel });
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }
  return results;
}

function buildPublicAuthorName(reg: StudentRegistration): string {
  if (!reg.showNamePublicly) {
    return 'প্রাক্তন শিক্ষার্থী';
  }
  const full = reg.fullName.trim();
  const nick = (reg.nickName ?? '').trim();
  if (nick.length > 0) {
    const combined = `${full} (${nick})`;
    return combined.length <= 80 ? combined : full.slice(0, 80);
  }
  return full.slice(0, 80) || 'প্রাক্তন শিক্ষার্থী';
}

function isSafeEnter(e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>): boolean {
  return e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229;
}

export function ProposalComposer({
  category,
  uid,
  hasAuthUser = false,
  studentRegistration,
  voterMeta,
  existingOptions,
  existingVoteOptionId,
  votingOpen,
  isExpanded,
  onExpandedChange,
  onScrollToRegister,
  onVoteExisting,
  onSignInGoogle,
}: ProposalComposerProps) {
  const [eventDate, setEventDate] = useState('');
  const [dateNote, setDateNote] = useState('');
  const [feeRaw, setFeeRaw] = useState('');
  const [feeNote, setFeeNote] = useState('');
  const [spotName, setSpotName] = useState('');
  const [spotLocation, setSpotLocation] = useState('');
  const [spotReason, setSpotReason] = useState('');
  const [autoVoteChoice, setAutoVoteChoice] = useState<boolean | null>(null);
  const autoVote = autoVoteChoice ?? existingVoteOptionId === null;
  const [submitting, setSubmitting] = useState(false);
  const [votingExisting, setVotingExisting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const copy = CATEGORY_COPY[category];
  const isRegistered = studentRegistration !== null;
  const canInteract = isRegistered && votingOpen;

  const fridayChips = useMemo(() => getUpcomingFridays(), []);

  const parsedFee = useMemo(() => parseBdtDigits(feeRaw), [feeRaw]);

  const activeExistingKeys = useMemo(() => {
    const map = new Map<string, PollOption>();
    for (const opt of existingOptions) {
      if (opt.status === 'active' && opt.category === category && opt.normalizedKey) {
        map.set(opt.normalizedKey, opt);
      }
    }
    return map;
  }, [existingOptions, category]);

  const candidateKey = useMemo(() => {
    if (category === 'date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate.trim())) {
        return '';
      }
      return normalizeOptionKey('date', { eventDate: eventDate.trim() });
    }
    if (category === 'fee') {
      if (parsedFee === null || Number.isNaN(parsedFee) || parsedFee < 0 || parsedFee > MAX_FEE_BDT) {
        return '';
      }
      return normalizeOptionKey('fee', { feeAmount: parsedFee });
    }
    if (spotName.trim().length < 2) {
      return '';
    }
    return normalizeOptionKey('spot', { title: spotName.trim() });
  }, [category, eventDate, parsedFee, spotName]);

  const duplicateOption = candidateKey ? activeExistingKeys.get(candidateKey) ?? null : null;

  function resetCategoryFields() {
    if (category === 'date') {
      setEventDate('');
      setDateNote('');
    } else if (category === 'fee') {
      setFeeRaw('');
      setFeeNote('');
    } else {
      setSpotName('');
      setSpotLocation('');
      setSpotReason('');
    }
  }

  function handleOpenToggle() {
    setFormError(null);
    setSuccessMsg(null);
    setAutoVoteChoice(null);
    onExpandedChange(!isExpanded);
  }

  function handleInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Guard Bengali Avro / IME conversion before allowing form submit on Enter.
    if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) {
      e.preventDefault();
      return;
    }
    if (isSafeEnter(e) && duplicateOption !== null) {
      e.preventDefault();
    }
  }

  async function handleVoteDuplicate() {
    if (!duplicateOption || !canInteract) {
      return;
    }
    setFormError(null);
    setVotingExisting(true);
    try {
      const ok = await onVoteExisting(duplicateOption.id);
      if (ok) {
        setSuccessMsg(`“${duplicateOption.title}” অপশনটিতে আপনার ভোট সফলভাবে সংরক্ষিত হয়েছে।`);
      }
    } catch (err) {
      setFormError(formatFirebaseError(err).message);
    } finally {
      setVotingExisting(false);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);

    if (!votingOpen) {
      setFormError('কমিটির পক্ষ থেকে বর্তমানে ভোট গ্রহণ ও নতুন প্রস্তাব বন্ধ রাখা হয়েছে।');
      return;
    }
    if (!studentRegistration) {
      setFormError('নতুন অপশন প্রস্তাব করতে অনুগ্রহ করে উপরে রেজিস্ট্রেশন সম্পন্ন করুন।');
      return;
    }

    let title = '';
    let subtitle = '';
    let resolvedEventDate = '';
    let resolvedFee: number | null = null;
    let resolvedLocation = '';

    if (category === 'date') {
      resolvedEventDate = eventDate.trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(resolvedEventDate)) {
        setFormError('অনুগ্রহ করে ক্যালেন্ডার থেকে একটি সঠিক তারিখ বেছে নিন (বা উপরের শুক্রবারগুলোর একটি নির্বাচন করুন)।');
        return;
      }
      if (resolvedEventDate < MIN_EVENT_DATE || resolvedEventDate > MAX_EVENT_DATE) {
        setFormError('অনুগ্রহ করে ২০২৭ থেকে ২০২৮ সালের মধ্যে একটি তারিখ নির্বাচন করুন।');
        return;
      }
      title = formatEventDate(resolvedEventDate, resolvedEventDate);
      subtitle = dateNote.trim();
    } else if (category === 'fee') {
      if (parsedFee === null || Number.isNaN(parsedFee)) {
        setFormError('অনুগ্রহ করে সঠিক টাকার অঙ্ক লিখুন (ইংরেজি 0–9 অথবা বাংলা ০–৯ সংখ্যায়)।');
        return;
      }
      if (parsedFee < 0 || parsedFee > MAX_FEE_BDT) {
        setFormError(`ফি-এর পরিমাণ ৳০ থেকে ৳${toBengaliDigits(MAX_FEE_BDT.toLocaleString('en-US'))}-এর মধ্যে হতে হবে।`);
        return;
      }
      resolvedFee = Math.round(parsedFee);
      title = formatBdt(resolvedFee);
      subtitle = feeNote.trim();
    } else {
      const cleanedName = spotName.trim();
      if (cleanedName.length < 2) {
        setFormError('অনুগ্রহ করে পিকনিক স্পটের নাম লিখুন (কমপক্ষে ২ অক্ষর)।');
        return;
      }
      title = cleanedName;
      resolvedLocation = spotLocation.trim();
      subtitle = spotReason.trim();
    }

    if (duplicateOption !== null) {
      setFormError(
        `এই অপশনটি আগেই যোগ করা হয়েছে (“${duplicateOption.title}”)। নিচের “আগের অপশনটিতে ভোট দিন” বাটন ব্যবহার করুন।`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const activeUid = uid;
      if (!activeUid) {
        if (onSignInGoogle) {
          await onSignInGoogle();
        }
        setFormError('নতুন অপশন প্রস্তাব করতে অনুগ্রহ করে আগে Google দিয়ে লগইন করুন।');
        return;
      }

      const publicAuthorName = buildPublicAuthorName(studentRegistration);

      const created = await proposePollOption(
        activeUid,
        publicAuthorName,
        studentRegistration.batch,
        {
          category,
          title,
          subtitle,
          eventDate: resolvedEventDate,
          feeAmount: resolvedFee,
          location: resolvedLocation,
        },
        existingVoteOptionId,
        autoVote,
        voterMeta,
      );

      resetCategoryFields();
      setAutoVoteChoice(null);
      setSuccessMsg(
        autoVote
          ? `“${created.title}” তালিকায় যুক্ত হয়েছে এবং আপনার ভোটও গণনা হয়েছে।`
          : `“${created.title}” সফলভাবে লাইভ তালিকায় যুক্ত হয়েছে।`,
      );
      onExpandedChange(false);
    } catch (err) {
      setFormError(formatFirebaseError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  const publicPreviewName = studentRegistration
    ? buildPublicAuthorName(studentRegistration)
    : 'প্রাক্তন শিক্ষার্থী';

  return (
    <div id={`proposal-composer-${category}`} className="space-y-3">
      {successMsg ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start justify-between gap-3 rounded-xl border border-emerald/25 bg-emerald-soft/70 px-4 py-3 text-sm text-emerald"
        >
          <span className="flex items-start gap-2.5">
            <CheckIcon size={16} className="mt-0.5 shrink-0" />
            <span>{successMsg}</span>
          </span>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="shrink-0 rounded p-0.5 text-emerald/80 transition-colors hover:text-emerald"
            aria-label="বার্তাটি বন্ধ করুন"
          >
            <CloseIcon size={15} />
          </button>
        </div>
      ) : null}

      {!isExpanded ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-brass/45 bg-ivory/80 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">
              আপনার পছন্দের অপশন তালিকায় নেই?
            </p>
            <p className="text-xs leading-relaxed text-muted">
              {copy.buttonLabel} — সকল নিবন্ধিত প্রাক্তন শিক্ষার্থী এটি দেখতে ও ভোট দিতে পারবেন।
            </p>
          </div>

          <button
            type="button"
            onClick={
              canInteract
                ? handleOpenToggle
                : isRegistered
                  ? undefined
                  : !hasAuthUser && onSignInGoogle
                    ? () => void onSignInGoogle()
                    : onScrollToRegister
            }
            disabled={isRegistered && !votingOpen}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-emerald bg-paper px-4 py-2.5 text-sm font-semibold text-emerald transition-all duration-200 hover:bg-emerald hover:text-paper active:scale-[0.98] disabled:cursor-not-allowed disabled:border-line disabled:bg-linen disabled:text-muted"
          >
            <PlusIcon size={16} />
            <span>
              {!votingOpen
                ? 'প্রস্তাব গ্রহণ বন্ধ'
                : !hasAuthUser && !isRegistered
                  ? 'Google দিয়ে লগইন করুন'
                  : !isRegistered
                    ? 'প্রস্তাব দিতে নিবন্ধন করুন'
                    : 'নতুন অপশন যোগ করুন'}
            </span>
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-2xl border border-brass/45 bg-paper p-5 shadow-paper sm:p-6"
        >
          <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brass/35 bg-brass-soft text-brass-ink">
                {category === 'date' ? (
                  <CalendarIcon size={18} />
                ) : category === 'fee' ? (
                  <CoinIcon size={18} />
                ) : (
                  <MapPinIcon size={18} />
                )}
              </span>
              <div>
                <h3 className="font-bn-display text-xl font-semibold text-ink">
                  {copy.heading}
                </h3>
                <p className="text-xs leading-relaxed text-muted">
                  {copy.subtext}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenToggle}
              aria-label="প্রস্তাব ফর্ম বন্ধ করুন"
              className="rounded-lg border border-line p-2 text-muted transition-colors hover:bg-linen hover:text-ink active:scale-[0.98]"
            >
              <CloseIcon size={16} />
            </button>
          </div>

          <div className="mt-5 space-y-5">
            {category === 'date' ? (
              <>
                <div className="space-y-2">
                  <span className="block text-xs font-semibold tracking-wide text-muted">
                    দ্রুত বাছাই করুন — আসন্ন শুক্রবারগুলো
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {fridayChips.map((chip) => {
                      const chipKey = normalizeOptionKey('date', { eventDate: chip.iso });
                      const alreadyAdded = activeExistingKeys.has(chipKey);
                      const isPicked = eventDate === chip.iso;
                      return (
                        <button
                          key={chip.iso}
                          type="button"
                          onClick={() => {
                            setEventDate(chip.iso);
                            setFormError(null);
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium tabular-nums transition-all active:scale-[0.98] ${
                            isPicked
                              ? 'border-emerald bg-emerald text-paper'
                              : alreadyAdded
                                ? 'border-line bg-linen/70 text-muted hover:border-brass/40'
                                : 'border-line bg-ivory text-ink hover:border-emerald/50 hover:bg-emerald-soft/40'
                          }`}
                        >
                          <span>{chip.shortLabel}</span>
                          {alreadyAdded ? (
                            <span className="text-[10px] opacity-80">আছে</span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="proposal-event-date"
                      className="mb-1.5 block text-sm font-medium text-ink"
                    >
                      তারিখ নির্বাচন করুন <span className="text-danger">*</span>
                    </label>
                    <input
                      id="proposal-event-date"
                      type="date"
                      min={MIN_EVENT_DATE}
                      max={MAX_EVENT_DATE}
                      value={eventDate}
                      onChange={(e) => {
                        setEventDate(e.target.value);
                        setFormError(null);
                      }}
                      onKeyDown={handleInputKeyDown}
                      required
                      disabled={!canInteract || submitting}
                      className="w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-sm tabular-nums text-ink transition-colors focus:border-emerald focus:bg-paper disabled:opacity-60"
                    />
                    {eventDate && /^\d{4}-\d{2}-\d{2}$/.test(eventDate) ? (
                      <p className="mt-1.5 text-xs font-medium text-emerald">
                        প্রিভিউ: {formatEventDate(eventDate, eventDate)}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="proposal-date-note"
                      className="mb-1.5 block text-sm font-medium text-ink"
                    >
                      বিশেষ নোট / উপলক্ষ <span className="text-xs text-muted">(ঐচ্ছিক)</span>
                    </label>
                    <input
                      id="proposal-date-note"
                      type="text"
                      maxLength={180}
                      value={dateNote}
                      onChange={(e) => setDateNote(e.target.value)}
                      onKeyDown={handleInputKeyDown}
                      placeholder="যেমন: শীতকালীন শুক্রবার — স্কুল ছুটি"
                      disabled={!canInteract || submitting}
                      className="w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 transition-colors focus:border-emerald focus:bg-paper disabled:opacity-60"
                    />
                  </div>
                </div>
              </>
            ) : null}

            {category === 'fee' ? (
              <>
                <div className="space-y-2">
                  <span className="block text-xs font-semibold tracking-wide text-muted">
                    দ্রুত বাছাই করুন — প্রস্তাবিত ফি
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {FEE_QUICK_CHIPS.map((chip) => {
                      const isPicked = parsedFee !== null && !Number.isNaN(parsedFee) && parsedFee === chip.amount;
                      const chipKey = normalizeOptionKey('fee', { feeAmount: chip.amount });
                      const alreadyAdded = activeExistingKeys.has(chipKey);
                      return (
                        <button
                          key={chip.amount}
                          type="button"
                          onClick={() => {
                            setFeeRaw(String(chip.amount));
                            if (feeNote.trim().length === 0) {
                              setFeeNote(chip.note);
                            }
                            setFormError(null);
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium tabular-nums transition-all active:scale-[0.98] ${
                            isPicked
                              ? 'border-emerald bg-emerald text-paper'
                              : alreadyAdded
                                ? 'border-line bg-linen/70 text-muted hover:border-brass/40'
                                : 'border-line bg-ivory text-ink hover:border-emerald/50 hover:bg-emerald-soft/40'
                          }`}
                        >
                          <span>{chip.label}</span>
                          {alreadyAdded ? (
                            <span className="text-[10px] opacity-80">আছে</span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="proposal-fee-amount"
                      className="mb-1.5 block text-sm font-medium text-ink"
                    >
                      চাঁদা / ফি-এর পরিমাণ (৳) <span className="text-danger">*</span>
                    </label>
                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted"
                      >
                        ৳
                      </span>
                      <input
                        id="proposal-fee-amount"
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        value={feeRaw}
                        onChange={(e) => {
                          setFeeRaw(e.target.value);
                          setFormError(null);
                        }}
                        onKeyDown={handleInputKeyDown}
                        placeholder="যেমন: 800 বা ৮০০ (ফ্রি হলে 0)"
                        required
                        disabled={!canInteract || submitting}
                        className="w-full rounded-xl border border-line bg-ivory py-2.5 pl-8 pr-3.5 text-sm tabular-nums text-ink placeholder:text-muted/70 transition-colors focus:border-emerald focus:bg-paper disabled:opacity-60"
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-muted">
                      {parsedFee !== null && !Number.isNaN(parsedFee) && parsedFee >= 0 && parsedFee <= MAX_FEE_BDT
                        ? `প্রদর্শিত হবে: ${formatBdt(parsedFee)}`
                        : 'ইংরেজি (0–9) বা বাংলা (০–৯) সংখ্যা লিখুন · সর্বোচ্চ ৳৫০,০০০'}
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="proposal-fee-note"
                      className="mb-1.5 block text-sm font-medium text-ink"
                    >
                      এই ফি-তে কী কী থাকবে <span className="text-xs text-muted">(ঐচ্ছিক)</span>
                    </label>
                    <input
                      id="proposal-fee-note"
                      type="text"
                      maxLength={180}
                      value={feeNote}
                      onChange={(e) => setFeeNote(e.target.value)}
                      onKeyDown={handleInputKeyDown}
                      placeholder="যেমন: দুপুরের খাবার, উপহার, যাতায়াত"
                      disabled={!canInteract || submitting}
                      className="w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 transition-colors focus:border-emerald focus:bg-paper disabled:opacity-60"
                    />
                  </div>
                </div>
              </>
            ) : null}

            {category === 'spot' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="proposal-spot-name"
                      className="mb-1.5 block text-sm font-medium text-ink"
                    >
                      স্পটের নাম <span className="text-danger">*</span>
                    </label>
                    <input
                      id="proposal-spot-name"
                      type="text"
                      minLength={2}
                      maxLength={100}
                      value={spotName}
                      onChange={(e) => {
                        setSpotName(e.target.value);
                        setFormError(null);
                      }}
                      onKeyDown={handleInputKeyDown}
                      placeholder="যেমন: মাদ্রাসা প্রাঙ্গণ / রিভারফ্রন্ট রিসোর্ট"
                      required
                      disabled={!canInteract || submitting}
                      className="w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 transition-colors focus:border-emerald focus:bg-paper disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="proposal-spot-location"
                      className="mb-1.5 block text-sm font-medium text-ink"
                    >
                      এলাকা / ঠিকানা <span className="text-xs text-muted">(ঐচ্ছিক)</span>
                    </label>
                    <input
                      id="proposal-spot-location"
                      type="text"
                      maxLength={120}
                      value={spotLocation}
                      onChange={(e) => setSpotLocation(e.target.value)}
                      onKeyDown={handleInputKeyDown}
                      placeholder="যেমন: গাজীপুর / সাভার / মিরপুর, ঢাকা"
                      disabled={!canInteract || submitting}
                      className="w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 transition-colors focus:border-emerald focus:bg-paper disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="proposal-spot-reason"
                      className="text-sm font-medium text-ink"
                    >
                      কেন ভালো <span className="text-xs text-muted">(ঐচ্ছিক)</span>
                    </label>
                    <span className="text-xs tabular-nums text-muted">
                      {toBengaliDigits(spotReason.length)}/১৮০
                    </span>
                  </div>
                  <textarea
                    id="proposal-spot-reason"
                    rows={2}
                    maxLength={180}
                    value={spotReason}
                    onChange={(e) => setSpotReason(e.target.value)}
                    placeholder="আমাদের পুনর্মিলনীর জন্য এই জায়গাটি কেন আরামদায়ক ও স্মরণীয় হবে?"
                    disabled={!canInteract || submitting}
                    className="w-full resize-none rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 transition-colors focus:border-emerald focus:bg-paper disabled:opacity-60"
                  />
                </div>
              </div>
            ) : null}

            {/* Inline duplicate detection */}
            {duplicateOption !== null ? (
              <div
                role="status"
                aria-live="polite"
                className="flex flex-col gap-3 rounded-xl border border-brass/40 bg-brass-soft px-4 py-3 text-sm text-ink sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2.5">
                  <AlertIcon size={16} className="mt-0.5 shrink-0 text-brass-ink" />
                  <div>
                    <p className="font-semibold text-brass-ink">
                      এই অপশনটি আগেই যোগ করা হয়েছে: &ldquo;{duplicateOption.title}&rdquo;
                    </p>
                    <p className="text-xs tabular-nums text-muted">
                      বর্তমানে {toBengaliDigits(duplicateOption.voteCount)}টি ভোট রয়েছে
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleVoteDuplicate}
                  disabled={!canInteract || votingExisting || existingVoteOptionId === duplicateOption.id}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald px-3.5 py-2 text-xs font-semibold text-paper transition-colors hover:bg-emerald-deep active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
                >
                  {existingVoteOptionId === duplicateOption.id ? (
                    <>
                      <CheckIcon size={14} />
                      এটিই আপনার বর্তমান ভোট
                    </>
                  ) : votingExisting ? (
                    'ভোট সংরক্ষণ হচ্ছে...'
                  ) : (
                    'আগের অপশনটিতে ভোট দিন'
                  )}
                </button>
              </div>
            ) : null}

            {/* Auto-vote checkbox */}
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-ivory/70 px-3.5 py-2.5 text-sm text-ink transition-colors hover:bg-linen/50">
              <input
                type="checkbox"
                checked={autoVote}
                onChange={(e) => setAutoVoteChoice(e.target.checked)}
                disabled={!canInteract || submitting}
                className="mt-0.5 h-4 w-4 rounded border-line text-emerald accent-[#0F3D34]"
              />
              <span className="leading-snug">
                <span className="font-medium">এই নতুন প্রস্তাবে আমার ভোটও দিন</span>
                <span className="block text-xs text-muted">
                  {existingVoteOptionId
                    ? 'টিক দিলে এই বিভাগের আপনার আগের ভোটটি পরিবর্তন হয়ে এই নতুন অপশনে যুক্ত হবে।'
                    : 'যোগ করার সাথে সাথেই আপনার ভোট স্বয়ংক্রিয়ভাবে গণনা করা হবে।'}
                </span>
              </span>
            </label>

            {formError ? (
              <div
                role="alert"
                aria-live="assertive"
                className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
              >
                <AlertIcon size={16} className="mt-0.5 shrink-0" />
                <span>{formError}</span>
              </div>
            ) : null}

            <div className="flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted">
                প্রস্তাবটি প্রকাশ হবে:{' '}
                <strong className="font-semibold text-ink">
                  {publicPreviewName}
                </strong>
                {studentRegistration
                  ? ` · ব্যাচ ${toBengaliDigits(studentRegistration.batch)}`
                  : ''}
              </p>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleOpenToggle}
                  disabled={submitting}
                  className="rounded-xl border border-line bg-paper px-4 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-linen hover:text-ink active:scale-[0.98] disabled:opacity-60"
                >
                  বাতিল করুন
                </button>

                <button
                  type="submit"
                  disabled={!canInteract || submitting || duplicateOption !== null}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald px-5 py-2.5 text-sm font-semibold text-paper transition-all hover:bg-emerald-deep active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {submitting ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-paper/40 border-t-paper"
                      />
                      যোগ করা হচ্ছে...
                    </>
                  ) : (
                    <>
                      <PlusIcon size={15} />
                      লাইভ তালিকায় যোগ করুন
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
