'use client';

import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  CheckIcon,
  HomeIcon,
  LockIcon,
  MailIcon,
  PhoneIcon,
  ShieldIcon,
} from '@/components/Icons';
import { auth, googleProvider } from '@/lib/firebase';
import { formatFirebaseError } from '@/lib/firestore';
import {
  BATCH_YEARS,
  isValidEmail,
  isValidPhone,
  normalizeBdPhone,
  toBengaliDigits,
  type RegistrationPayload,
  type StudentRegistration,
} from '@/types/reunion';

interface RegistrationFormProps {
  existing?: StudentRegistration | null;
  sessionReady: boolean;
  backendNotice?: string | null;
  onSubmit: (payload: RegistrationPayload) => Promise<void>;
  onCancelEdit?: () => void;
  onGoogleSynced?: (email: string | null) => void;
}

interface FieldErrors {
  fullName?: string;
  nickName?: string;
  batch?: string;
  email?: string;
  phone?: string;
  presentAddress?: string;
  occupation?: string;
  memoryNote?: string;
}

export default function RegistrationForm({
  existing = null,
  sessionReady,
  backendNotice = null,
  onSubmit,
  onCancelEdit,
  onGoogleSynced,
}: RegistrationFormProps) {
  const isEditing = Boolean(existing);

  const [fullName, setFullName] = useState(existing?.fullName ?? '');
  const [nickName, setNickName] = useState(existing?.nickName ?? '');
  const [batch, setBatch] = useState<number | ''>(existing?.batch ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [phone, setPhone] = useState(existing?.phone ? normalizeBdPhone(existing.phone) : '');
  const [presentAddress, setPresentAddress] = useState(existing?.presentAddress ?? '');
  const [occupation, setOccupation] = useState(existing?.occupation ?? '');
  const [memoryNote, setMemoryNote] = useState(existing?.memoryNote ?? '');
  const [showNamePublicly, setShowNamePublicly] = useState(existing?.showNamePublicly ?? true);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [syncingGoogle, setSyncingGoogle] = useState(false);
  const [googleStatus, setGoogleStatus] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);

  const phoneIsValid = isValidPhone(phone);

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    const trimmedName = fullName.trim();
    const trimmedNick = nickName.trim();
    const trimmedEmail = email.trim();
    const cleanPhone = normalizeBdPhone(phone);
    const trimmedAddress = presentAddress.trim();
    const trimmedOccupation = occupation.trim();
    const trimmedMemory = memoryNote.trim();

    if (trimmedName.length < 2) {
      next.fullName = 'অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন (কমপক্ষে ২ অক্ষর)।';
    } else if (trimmedName.length > 120) {
      next.fullName = 'পূর্ণ নাম সর্বোচ্চ ১২০ অক্ষরের মধ্যে হতে হবে।';
    }

    if (trimmedNick.length > 50) {
      next.nickName = 'ডাকনাম সর্বোচ্চ ৫০ অক্ষরের মধ্যে হতে হবে।';
    }

    if (batch === '' || !BATCH_YEARS.includes(batch)) {
      next.batch = 'অনুগ্রহ করে ২০০৭ থেকে ২০২৭-এর মধ্যে আপনার দাখিল ব্যাচ নির্বাচন করুন।';
    }

    if (trimmedEmail.length === 0) {
      next.email = 'ইমেইল ঠিকানা অবশ্যই দিতে হবে।';
    } else if (!isValidEmail(trimmedEmail)) {
      next.email = 'অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা লিখুন (যেমন: name@example.com)।';
    }

    if (cleanPhone.length === 0) {
      next.phone = 'মোবাইল নম্বর অবশ্যই দিতে হবে।';
    } else if (!cleanPhone.startsWith('01')) {
      next.phone = 'মোবাইল নম্বর অবশ্যই 01 দিয়ে শুরু হতে হবে।';
    } else if (cleanPhone.length !== 11 || !isValidPhone(cleanPhone)) {
      next.phone = 'মোবাইল নম্বর ঠিক ১১ সংখ্যার হতে হবে (যেমন: 01712345678)।';
    }

    if (trimmedAddress.length < 4) {
      next.presentAddress = 'অনুগ্রহ করে আপনার বর্তমান ঠিকানা লিখুন (কমপক্ষে ৪ অক্ষর)।';
    } else if (trimmedAddress.length > 300) {
      next.presentAddress = 'বর্তমান ঠিকানা সর্বোচ্চ ৩০০ অক্ষরের মধ্যে হতে হবে।';
    }

    if (trimmedOccupation.length > 100) {
      next.occupation = 'পেশা / পড়াশোনার তথ্য সর্বোচ্চ ১০০ অক্ষরের মধ্যে হতে হবে।';
    }

    if (trimmedMemory.length > 280) {
      next.memoryNote = 'স্মৃতি বা সালাম সর্বোচ্চ ২৮০ অক্ষরের মধ্যে হতে হবে।';
    }

    return next;
  };

  const handleFormKeyDown = (event: React.KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Enter') {
      return;
    }
    // Protect Bengali Avro / IME phonetic composition from premature submit.
    if (event.nativeEvent.isComposing || event.keyCode === 229) {
      event.preventDefault();
      return;
    }
    const target = event.target;
    if (target instanceof HTMLTextAreaElement || target instanceof HTMLButtonElement) {
      return;
    }
  };

  const handlePhoneChange = (raw: string) => {
    const normalized = normalizeBdPhone(raw);
    setPhone(normalized);
    if (errors.phone) {
      setErrors((prev) => ({ ...prev, phone: undefined }));
    }
  };

  const handlePhonePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text');
    if (pasted.length > 0) {
      event.preventDefault();
      handlePhoneChange(pasted);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setSubmitError(null);
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0 || batch === '') {
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        fullName: fullName.trim(),
        nickName: nickName.trim().slice(0, 50),
        batch,
        email: email.trim().toLowerCase(),
        phone: normalizeBdPhone(phone),
        presentAddress: presentAddress.trim(),
        occupation: occupation.trim().slice(0, 100),
        memoryNote: memoryNote.trim().slice(0, 280),
        showNamePublicly,
      });
    } catch (err: unknown) {
      const info = formatFirebaseError(err);
      setSubmitError(info.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSync = async () => {
    if (syncingGoogle) {
      return;
    }
    setGoogleError(null);
    setGoogleStatus(null);
    setSyncingGoogle(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const userEmail = result.user.email ?? null;
      if (userEmail && email.trim().length === 0) {
        setEmail(userEmail);
      }
      if (result.user.displayName && fullName.trim().length === 0) {
        setFullName(result.user.displayName);
      }
      setGoogleStatus(
        userEmail
          ? `${userEmail} অ্যাকাউন্টের সাথে যুক্ত হয়েছে। আগে নিবন্ধন করা থাকলে আপনার পাস স্বয়ংক্রিয়ভাবে চলে আসবে।`
          : 'Google অ্যাকাউন্ট সফলভাবে সিঙ্ক হয়েছে।',
      );
      onGoogleSynced?.(userEmail);
    } catch (err: unknown) {
      const info = formatFirebaseError(err);
      setGoogleError(info.message);
    } finally {
      setSyncingGoogle(false);
    }
  };

  const handlePickYear = (year: number) => {
    setBatch(year);
    if (errors.batch) {
      setErrors((prev) => ({ ...prev, batch: undefined }));
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-paper shadow-card">
      {/* Archival sheet header */}
      <div className="border-b border-line bg-linen/55 px-5 py-5 sm:px-8 sm:py-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-bn text-[12px] font-semibold tracking-[0.06em] text-brass-ink">
              {isEditing ? 'নিবন্ধিত তথ্য হালনাগাদ' : 'অংশগ্রহণকারী নিবন্ধন পত্র'}
            </p>
            <h2 className="mt-1 font-bn-display text-[28px] sm:text-[34px] font-bold leading-[1.15] text-emerald">
              {isEditing ? 'আপনার নিবন্ধন তথ্য পরিবর্তন করুন' : 'ছাত্রী রেজিস্ট্রেশন ফর্ম'}
            </h2>
            <p className="mt-1.5 font-bn text-[15px] leading-[1.6] text-muted">
              ১ মিনিটে নিবন্ধন করে সংগ্রহ করুন ডিজিটাল পাস ও দিন আপনার মূল্যবান ভোট।
            </p>
          </div>
          {isEditing && onCancelEdit ? (
            <button
              type="button"
              onClick={onCancelEdit}
              className="rounded-md border border-line bg-paper px-3.5 py-2 font-bn text-[13px] font-semibold text-ink transition-colors hover:border-brass/60 hover:bg-ivory active:scale-[0.98]"
            >
              বাতিল করুন
            </button>
          ) : null}
        </div>

        {/* Private-by-design assurance bar */}
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald/20 bg-emerald-soft/75 px-3.5 py-2.5 font-bn text-[13px] leading-[1.55] text-emerald">
          <LockIcon size={15} className="mt-0.5 shrink-0 text-emerald" />
          <p>
            <strong>গোপনীয়তার নিশ্চয়তা:</strong> আপনার ইমেইল, মোবাইল নম্বর ও বর্তমান ঠিকানা
            কখনোই পাবলিকলি দেখানো হয় না — শুধুমাত্র আপনি ও পুনর্মিলনী কমিটি দেখতে পারবেন।
          </p>
        </div>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        onKeyDown={handleFormKeyDown}
        className="space-y-6 px-5 py-6 sm:px-8 sm:py-8"
      >
        {/* Row 1: Separate Full Name & Nickname boxes */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="reg-full-name"
              className="block font-bn text-[14px] font-semibold text-ink"
            >
              পূর্ণ নাম{' '}
              <span className="text-danger" aria-hidden="true">
                *
              </span>
            </label>
            <input
              id="reg-full-name"
              name="fullName"
              type="text"
              required
              autoComplete="name"
              maxLength={120}
              value={fullName}
              onChange={(event) => {
                setFullName(event.target.value);
                if (errors.fullName) {
                  setErrors((prev) => ({ ...prev, fullName: undefined }));
                }
              }}
              placeholder="যেমন: নুসরাত জাহান"
              aria-invalid={Boolean(errors.fullName)}
              aria-describedby={errors.fullName ? 'reg-full-name-error' : undefined}
              className={`mt-1.5 block min-h-[46px] w-full rounded-md border bg-ivory/60 px-3.5 py-2.5 font-bn text-[15px] text-ink placeholder:text-muted/65 transition-colors focus:border-emerald focus:bg-paper ${
                errors.fullName ? 'border-danger' : 'border-line'
              }`}
            />
            {errors.fullName ? (
              <p
                id="reg-full-name-error"
                className="mt-1.5 font-bn text-[12px] font-medium text-danger"
              >
                {errors.fullName}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="reg-nick-name"
              className="block font-bn text-[14px] font-semibold text-ink"
            >
              ডাকনাম{' '}
              <span className="text-[12px] font-normal text-muted">(ঐচ্ছিক)</span>
            </label>
            <input
              id="reg-nick-name"
              name="nickName"
              type="text"
              autoComplete="nickname"
              maxLength={50}
              value={nickName}
              onChange={(event) => {
                setNickName(event.target.value);
                if (errors.nickName) {
                  setErrors((prev) => ({ ...prev, nickName: undefined }));
                }
              }}
              placeholder="যেমন: মিম / রুনা (ঐচ্ছিক)"
              aria-invalid={Boolean(errors.nickName)}
              aria-describedby={errors.nickName ? 'reg-nick-name-error' : 'reg-nick-name-hint'}
              className={`mt-1.5 block min-h-[46px] w-full rounded-md border bg-ivory/60 px-3.5 py-2.5 font-bn text-[15px] text-ink placeholder:text-muted/65 transition-colors focus:border-emerald focus:bg-paper ${
                errors.nickName ? 'border-danger' : 'border-line'
              }`}
            />
            <p id="reg-nick-name-hint" className="mt-1.5 font-bn text-[12px] text-muted">
              ব্যাচ ওয়াল ও পাস কার্ডে দেখানো হবে
            </p>
            {errors.nickName ? (
              <p
                id="reg-nick-name-error"
                className="mt-1 font-bn text-[12px] font-medium text-danger"
              >
                {errors.nickName}
              </p>
            ) : null}
          </div>
        </div>

        {/* Row 2: ULTRA-EASY 1-Tap 21-Year Dakhil Batch Grid (NO dropdown, NO era tabs) */}
        <div className="rounded-lg border border-line bg-ivory/65 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              id="reg-batch-label"
              className="font-bn text-[14px] font-semibold text-ink"
            >
              দাখিল ব্যাচ নির্বাচন করুন (২০০৭–২০২৭){' '}
              <span className="text-danger" aria-hidden="true">
                *
              </span>
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-bn text-[12px] font-semibold tabular-nums ${
                batch !== ''
                  ? 'border border-emerald/25 bg-emerald-soft text-emerald'
                  : 'border border-line bg-paper text-muted'
              }`}
            >
              {batch !== '' ? (
                <>
                  <CheckIcon size={13} className="text-success" />
                  <span>
                    নির্বাচিত: দাখিল {toBengaliDigits(batch)} ({batch})
                  </span>
                </>
              ) : (
                <span>একটি বছর ট্যাপ করুন</span>
              )}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-labelledby="reg-batch-label"
            aria-invalid={Boolean(errors.batch)}
            aria-describedby={errors.batch ? 'reg-batch-error' : undefined}
            className="mt-3.5 grid grid-cols-3 gap-2 sm:grid-cols-7"
          >
            {BATCH_YEARS.map((year) => {
              const selected = batch === year;
              return (
                <button
                  key={year}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => handlePickYear(year)}
                  className={`relative flex min-h-[46px] items-center justify-center gap-1 rounded-md border px-2 py-2 font-sans text-[15px] font-semibold tabular-nums transition-all active:scale-[0.96] ${
                    selected
                      ? 'border-emerald bg-emerald text-paper ring-2 ring-brass/70 ring-offset-1 ring-offset-ivory shadow-paper'
                      : 'border-line bg-paper text-ink hover:border-brass/75 hover:bg-brass-soft/65 hover:text-emerald'
                  }`}
                >
                  <span>{year}</span>
                  {selected ? (
                    <CheckIcon size={14} className="shrink-0 text-[#F0D6A0]" />
                  ) : null}
                </button>
              );
            })}
          </div>

          {errors.batch ? (
            <p
              id="reg-batch-error"
              className="mt-2.5 font-bn text-[12px] font-medium text-danger"
            >
              {errors.batch}
            </p>
          ) : null}
        </div>

        {/* Row 3: Email + Strict 11-digit Phone */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="reg-email"
              className="block font-bn text-[14px] font-semibold text-ink"
            >
              ইমেইল ঠিকানা{' '}
              <span className="text-danger" aria-hidden="true">
                *
              </span>
            </label>
            <div className="relative mt-1.5">
              <MailIcon
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                id="reg-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                maxLength={254}
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (errors.email) {
                    setErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                placeholder="name@example.com"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'reg-email-error' : undefined}
                className={`block min-h-[46px] w-full rounded-md border bg-ivory/60 py-2.5 pl-10 pr-3.5 font-sans text-[15px] text-ink placeholder:text-muted/65 transition-colors focus:border-emerald focus:bg-paper ${
                  errors.email ? 'border-danger' : 'border-line'
                }`}
              />
            </div>
            {errors.email ? (
              <p
                id="reg-email-error"
                className="mt-1.5 font-bn text-[12px] font-medium text-danger"
              >
                {errors.email}
              </p>
            ) : null}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="reg-phone"
                className="block font-bn text-[14px] font-semibold text-ink"
              >
                মোবাইল নম্বর{' '}
                <span className="text-danger" aria-hidden="true">
                  *
                </span>
              </label>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-sans text-[11px] font-semibold tabular-nums ${
                  phoneIsValid
                    ? 'bg-emerald-soft text-success'
                    : phone.length > 0 && !phone.startsWith('01')
                      ? 'bg-danger/10 text-danger'
                      : 'bg-linen text-muted'
                }`}
              >
                {phone.length}/11
                {phoneIsValid ? <CheckIcon size={12} className="text-success" /> : null}
              </span>
            </div>
            <div className="relative mt-1.5">
              <PhoneIcon
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                id="reg-phone"
                name="phone"
                type="tel"
                required
                autoComplete="tel"
                inputMode="numeric"
                maxLength={11}
                value={phone}
                onChange={(event) => handlePhoneChange(event.target.value)}
                onPaste={handlePhonePaste}
                placeholder="017XXXXXXXX"
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'reg-phone-error' : 'reg-phone-hint'}
                className={`block min-h-[46px] w-full rounded-md border bg-ivory/60 py-2.5 pl-10 pr-3.5 font-sans text-[15px] tracking-[0.04em] text-ink tabular-nums placeholder:text-muted/65 transition-colors focus:border-emerald focus:bg-paper ${
                  errors.phone ? 'border-danger' : 'border-line'
                }`}
              />
            </div>
            <p id="reg-phone-hint" className="mt-1.5 font-bn text-[12px] text-muted">
              শুধুমাত্র ১১ সংখ্যার মোবাইল নম্বর (01 দিয়ে শুরু) — সম্পূর্ণ গোপন থাকবে।
            </p>
            {errors.phone ? (
              <p
                id="reg-phone-error"
                className="mt-1 font-bn text-[12px] font-medium text-danger"
              >
                {errors.phone}
              </p>
            ) : null}
          </div>
        </div>

        {/* Row 4: Occupation */}
        <div>
          <label
            htmlFor="reg-occupation"
            className="block font-bn text-[14px] font-semibold text-ink"
          >
            বর্তমান পেশা / পড়াশোনা{' '}
            <span className="text-[12px] font-normal text-muted">(ঐচ্ছিক)</span>
          </label>
          <input
            id="reg-occupation"
            name="occupation"
            type="text"
            maxLength={100}
            value={occupation}
            onChange={(event) => {
              setOccupation(event.target.value);
              if (errors.occupation) {
                setErrors((prev) => ({ ...prev, occupation: undefined }));
              }
            }}
            placeholder="যেমন: শিক্ষিকা, ডাক্তার, শিক্ষার্থী"
            aria-invalid={Boolean(errors.occupation)}
            aria-describedby={errors.occupation ? 'reg-occupation-error' : undefined}
            className={`mt-1.5 block min-h-[46px] w-full rounded-md border bg-ivory/60 px-3.5 py-2.5 font-bn text-[15px] text-ink placeholder:text-muted/65 transition-colors focus:border-emerald focus:bg-paper ${
              errors.occupation ? 'border-danger' : 'border-line'
            }`}
          />
          {errors.occupation ? (
            <p
              id="reg-occupation-error"
              className="mt-1.5 font-bn text-[12px] font-medium text-danger"
            >
              {errors.occupation}
            </p>
          ) : null}
        </div>

        {/* Row 5: Present Address (required) */}
        <div>
          <label
            htmlFor="reg-address"
            className="block font-bn text-[14px] font-semibold text-ink"
          >
            বর্তমান ঠিকানা{' '}
            <span className="text-danger" aria-hidden="true">
              *
            </span>
          </label>
          <div className="relative mt-1.5">
            <HomeIcon
              size={16}
              className="pointer-events-none absolute left-3.5 top-3.5 text-muted"
            />
            <textarea
              id="reg-address"
              name="presentAddress"
              required
              rows={2}
              maxLength={300}
              value={presentAddress}
              onChange={(event) => {
                setPresentAddress(event.target.value);
                if (errors.presentAddress) {
                  setErrors((prev) => ({ ...prev, presentAddress: undefined }));
                }
              }}
              placeholder="এলাকা / থানা, জেলা, শহর (সম্পূর্ণ গোপন থাকবে)"
              aria-invalid={Boolean(errors.presentAddress)}
              aria-describedby={errors.presentAddress ? 'reg-address-error' : undefined}
              className={`block w-full rounded-md border bg-ivory/60 py-2.5 pl-10 pr-3.5 font-bn text-[15px] leading-[1.6] text-ink placeholder:text-muted/65 transition-colors focus:border-emerald focus:bg-paper ${
                errors.presentAddress ? 'border-danger' : 'border-line'
              }`}
            />
          </div>
          {errors.presentAddress ? (
            <p
              id="reg-address-error"
              className="mt-1.5 font-bn text-[12px] font-medium text-danger"
            >
              {errors.presentAddress}
            </p>
          ) : null}
        </div>

        {/* Row 6: Short Memory / Salam (optional, 280 chars) */}
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="reg-memory"
              className="block font-bn text-[14px] font-semibold text-ink"
            >
              মাদ্রাসার একটি স্মৃতি বা সালাম{' '}
              <span className="text-[12px] font-normal text-muted">(ঐচ্ছিক)</span>
            </label>
            <span
              className={`font-bn text-[12px] tabular-nums ${
                memoryNote.length >= 260 ? 'font-semibold text-warning' : 'text-muted'
              }`}
            >
              {toBengaliDigits(memoryNote.length)}/২৮০
            </span>
          </div>
          <textarea
            id="reg-memory"
            name="memoryNote"
            rows={3}
            maxLength={280}
            value={memoryNote}
            onChange={(event) => {
              setMemoryNote(event.target.value);
              if (errors.memoryNote) {
                setErrors((prev) => ({ ...prev, memoryNote: undefined }));
              }
            }}
            placeholder="প্রিয় কোনো শিক্ষিকা, বান্ধবী বা মাদ্রাসার কোনো মধুর স্মৃতি লিখুন — অথবা সহপাঠীদের জন্য সালাম রেখে যান..."
            aria-invalid={Boolean(errors.memoryNote)}
            aria-describedby={errors.memoryNote ? 'reg-memory-error' : undefined}
            className={`mt-1.5 block w-full rounded-md border bg-ivory/60 px-3.5 py-2.5 font-bn text-[15px] leading-[1.65] text-ink placeholder:text-muted/65 transition-colors focus:border-emerald focus:bg-paper ${
              errors.memoryNote ? 'border-danger' : 'border-line'
            }`}
          />
          {errors.memoryNote ? (
            <p
              id="reg-memory-error"
              className="mt-1.5 font-bn text-[12px] font-medium text-danger"
            >
              {errors.memoryNote}
            </p>
          ) : null}
        </div>

        {/* Public visibility checkbox */}
        <label
          htmlFor="reg-public-name"
          className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-ivory/70 p-3.5 transition-colors hover:border-brass/50"
        >
          <input
            id="reg-public-name"
            type="checkbox"
            checked={showNamePublicly}
            onChange={(event) => setShowNamePublicly(event.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 rounded border-line accent-emerald"
          />
          <span className="font-bn text-[14px] leading-[1.55] text-ink">
            <strong className="font-semibold">
              পাবলিক ব্যাচ ওয়ালে আমার নাম ও ডাকনাম দেখান
            </strong>
            <span className="mt-0.5 block text-[12px] text-muted">
              টিক চিহ্ন তুলে দিলে ব্যাচ ওয়ালে ডাকনাম ছাড়াই কেবল{' '}
              <em>&ldquo;প্রাক্তন ছাত্রী&rdquo;</em> দেখানো হবে। আপনার ইমেইল, মোবাইল নম্বর ও
              বর্তমান ঠিকানা <strong>সর্বদা সম্পূর্ণ গোপন</strong> থাকবে।
            </span>
          </span>
        </label>

        {submitError ? (
          <div
            role="alert"
            className="rounded-lg border border-danger/35 bg-danger/5 px-4 py-3 font-bn text-[13px] font-medium text-danger"
          >
            {submitError}
          </div>
        ) : null}

        {backendNotice && !sessionReady && !submitError ? (
          <div
            role="status"
            className="rounded-lg border border-warning/35 bg-brass-soft px-4 py-3 font-bn text-[13px] leading-[1.55] text-ink"
          >
            {backendNotice}
          </div>
        ) : null}

        <div className="flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-emerald px-6 py-3 font-bn text-[15px] font-semibold text-paper shadow-paper transition-all hover:bg-emerald-deep disabled:cursor-not-allowed disabled:opacity-65 active:scale-[0.98] sm:w-auto"
          >
            <CheckIcon size={17} />
            <span>
              {submitting
                ? isEditing
                  ? 'তথ্য সংরক্ষণ হচ্ছে...'
                  : 'আপনার পাস তৈরি হচ্ছে...'
                : isEditing
                  ? 'তথ্য আপডেট করুন'
                  : 'নিবন্ধন সম্পন্ন করুন ও পাস নিন'}
            </span>
          </button>

          <div className="text-left sm:text-right">
            <button
              type="button"
              disabled={syncingGoogle}
              onClick={handleGoogleSync}
              className="inline-flex items-center gap-1.5 font-bn text-[13px] font-semibold text-brass-ink underline underline-offset-4 transition-colors hover:text-emerald disabled:opacity-60"
            >
              <ShieldIcon size={14} />
              <span>
                {syncingGoogle
                  ? 'Google সাইন-ইন খোলা হচ্ছে...'
                  : 'অন্য ডিভাইসে আগে নিবন্ধন করেছেন? Google দিয়ে সিঙ্ক করুন'}
              </span>
            </button>
          </div>
        </div>

        {googleStatus ? (
          <p role="status" className="font-bn text-[13px] font-medium text-success">
            {googleStatus}
          </p>
        ) : null}
        {googleError ? (
          <p role="alert" className="font-bn text-[13px] font-medium text-danger">
            {googleError}
          </p>
        ) : null}
      </form>
    </div>
  );
}
