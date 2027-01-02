'use client';

import { useState, type FormEvent, type KeyboardEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  sendEmailVerification,
  signInWithEmailAndPassword,
  type User,
} from 'firebase/auth';
import { auth, signInWithGoogle } from '@/lib/firebase';
import {
  AlertIcon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  HomeIcon,
  LockIcon,
  MailIcon,
  ShieldIcon,
  SignOutIcon,
} from '@/components/Icons';

export interface AdminAuthGateProps {
  currentUser: User | null;
  isMatchedAdminEmail: boolean;
  initialError?: string | null;
  onSignOut: () => Promise<void>;
  onAuthSuccess?: (user: User) => void;
  onReloadUser?: () => Promise<void>;
}

interface AuthFeedback {
  code: string;
  message: string;
  showSetupTip: boolean;
}

function mapAdminAuthError(err: unknown): AuthFeedback {
  const code =
    typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string'
      ? err.code
      : 'auth/unknown';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'সাইন-ইন সম্পন্ন হওয়ার আগেই Google উইন্ডোটি বন্ধ করা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
        showSetupTip: false,
      };
    case 'auth/popup-blocked':
      return {
        code,
        message: 'ব্রাউজার সাইন-ইন পপ-আপ আটকে দিয়েছে। পপ-আপ অনুমতি দিয়ে আবার ক্লিক করুন।',
        showSetupTip: false,
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        message: 'অন্য একটি সাইন-ইন উইন্ডো ইতিমধ্যেই খোলা রয়েছে। সেটি সম্পন্ন বা বন্ধ করে আবার চেষ্টা করুন।',
        showSetupTip: false,
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message: 'এই ডোমেইনটি এখনো Firebase Authentication-এ অনুমোদিত নয়। অনুমোদিত ডোমেইনে যুক্ত করে আবার চেষ্টা করুন।',
        showSetupTip: true,
      };
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return {
        code,
        message: 'এই সাইন-ইন পদ্ধতিটি বর্তমানে Firebase Console (brgm2007)-এ চালু নেই।',
        showSetupTip: true,
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        message: 'ইমেইল অথবা পাসওয়ার্ড মেলেনি। প্রয়োজনে "Google দিয়ে সাইন ইন করুন" ব্যবহার করুন।',
        showSetupTip: false,
      };
    case 'auth/invalid-email':
      return {
        code,
        message: 'অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা লিখুন।',
        showSetupTip: false,
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: 'অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ অপেক্ষা করুন অথবা Google দিয়ে সাইন ইন করুন।',
        showSetupTip: false,
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: 'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
        showSetupTip: false,
      };
    default:
      return {
        code,
        message: 'এই মুহূর্তে সাইন ইন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
        showSetupTip: false,
      };
  }
}

function GoogleMark() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z"
      />
    </svg>
  );
}

export function AdminAuthGate({
  currentUser,
  isMatchedAdminEmail,
  initialError = null,
  onSignOut,
  onAuthSuccess,
  onReloadUser,
}: AdminAuthGateProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [signOutLoading, setSignOutLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifySent, setVerifySent] = useState(false);
  const [reloadLoading, setReloadLoading] = useState(false);
  const [feedback, setFeedback] = useState<AuthFeedback | null>(null);

  const isSignedInNonAnon = currentUser !== null && !currentUser.isAnonymous;
  const signedInEmail = currentUser?.email ?? '';
  const isUnverifiedMatchedAdmin =
    isSignedInNonAnon && isMatchedAdminEmail && currentUser.emailVerified !== true;
  const isStudentAccount = isSignedInNonAnon && !isMatchedAdminEmail;
  const busy = googleLoading || emailLoading || signOutLoading || verifyLoading || reloadLoading;
  const activeFeedback: AuthFeedback | null =
    feedback ??
    (initialError
      ? {
          code: '',
          message: initialError,
          showSetupTip:
            initialError.includes('auth/unauthorized-domain') ||
            initialError.includes('auth/operation-not-allowed') ||
            initialError.includes('auth/admin-restricted-operation'),
        }
      : null);

  async function handleGoogleSignIn() {
    setFeedback(null);
    setGoogleLoading(true);
    let redirecting = false;
    try {
      const result = await signInWithGoogle();
      if (result.redirected) {
        redirecting = true;
        return;
      }
      if (result.user) {
        onAuthSuccess?.(result.user);
        return;
      }
      if (result.errorMessage) {
        const code = result.errorCode ?? 'auth/unknown';
        setFeedback({
          code,
          message: result.errorMessage,
          showSetupTip:
            code === 'auth/unauthorized-domain' ||
            code === 'auth/operation-not-allowed' ||
            code === 'auth/admin-restricted-operation',
        });
      }
    } catch (err: unknown) {
      setFeedback(mapAdminAuthError(err));
    } finally {
      if (!redirecting) {
        setGoogleLoading(false);
      }
    }
  }

  async function submitEmailForm() {
    const trimmedEmail = email.trim().toLowerCase();
    if (
      trimmedEmail.length === 0 ||
      !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmedEmail)
    ) {
      setFeedback({
        code: 'validation/email',
        message: 'অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা লিখুন।',
        showSetupTip: false,
      });
      return;
    }
    if (password.length < 6) {
      setFeedback({
        code: 'validation/password',
        message: 'অনুগ্রহ করে অন্তত ৬ অক্ষরের পাসওয়ার্ড দিন।',
        showSetupTip: false,
      });
      return;
    }

    setFeedback(null);
    setEmailLoading(true);
    try {
      const credential = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      if (credential.user) {
        onAuthSuccess?.(credential.user);
      }
    } catch (err: unknown) {
      setFeedback(mapAdminAuthError(err));
    } finally {
      setEmailLoading(false);
    }
  }

  function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void submitEmailForm();
  }

  function handleInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) {
      e.preventDefault();
      if (!busy) {
        void submitEmailForm();
      }
    }
  }

  async function handleSignOutClick() {
    setFeedback(null);
    setVerifySent(false);
    setSignOutLoading(true);
    try {
      await onSignOut();
    } catch (err: unknown) {
      setFeedback(mapAdminAuthError(err));
    } finally {
      setSignOutLoading(false);
    }
  }

  async function handleSendVerification() {
    if (!currentUser) {
      return;
    }
    setFeedback(null);
    setVerifyLoading(true);
    try {
      await sendEmailVerification(currentUser);
      setVerifySent(true);
    } catch (err: unknown) {
      setFeedback(mapAdminAuthError(err));
    } finally {
      setVerifyLoading(false);
    }
  }

  async function handleReloadVerification() {
    if (!onReloadUser) {
      return;
    }
    setFeedback(null);
    setReloadLoading(true);
    try {
      await onReloadUser();
    } catch (err: unknown) {
      setFeedback(mapAdminAuthError(err));
    } finally {
      setReloadLoading(false);
    }
  }

  return (
    <main
      id="main-content"
      className="min-h-[100dvh] bg-ivory px-4 py-10 sm:px-6 flex flex-col items-center justify-center"
    >
      <div className="w-full max-w-md">
        <div className="mb-5 flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-line bg-paper px-4 py-1.5 text-xs font-medium text-muted transition-colors hover:border-brass hover:text-emerald"
          >
            <HomeIcon size={14} />
            <span>পুনর্মিলনী পোর্টালে ফিরে যান</span>
          </Link>
        </div>

        <section
          aria-labelledby="admin-gate-heading"
          className="relative overflow-hidden rounded-2xl border border-line bg-paper p-6 sm:p-8 shadow-card"
        >
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-emerald" />

          <div className="flex flex-col items-center text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-paper p-1.5 ring-1 ring-brass/60 shadow-paper">
              <Image
                src="/images/brgm-logo.png"
                alt="বেগম রোকেয়া গার্লস মাদ্রাসা লোগো"
                width={68}
                height={68}
                priority
                className="h-full w-full object-contain"
              />
            </div>

            <p className="mt-4 font-display text-xs font-semibold uppercase tracking-[0.16em] text-brass-ink">
              BEGOM ROKEYA GIRLS MADRASAH REUNION
            </p>
            <h1
              id="admin-gate-heading"
              className="mt-1.5 font-bn-display text-2xl sm:text-3xl font-bold tracking-tight text-emerald-deep"
            >
              অ্যাডমিন কমান্ড ডেস্ক
            </h1>
            <p className="mt-1 text-sm text-muted">
              অ্যাডমিন প্যানেল · সংরক্ষিত প্রবেশাধিকার
            </p>

            <div className="mt-4 inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-brass-soft px-3.5 py-1.5 text-xs font-medium text-brass-ink">
              <ShieldIcon size={14} className="shrink-0" />
              <span>শুধুমাত্র অনুমোদিত কমিটি অ্যাকাউন্ট</span>
            </div>
          </div>

          <div className="heirloom-rule my-6" aria-hidden="true" />

          {isStudentAccount ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#C6DDD4] bg-emerald-soft/60 p-4 text-left">
                <div className="flex items-start gap-3">
                  <ShieldIcon size={18} className="mt-0.5 shrink-0 text-emerald" />
                  <div className="min-w-0 space-y-1.5 text-sm">
                    <h2 className="font-semibold text-emerald-deep">
                      আপনি সাধারণ অ্যাকাউন্ট হিসেবে লগইন আছেন
                    </h2>
                    {signedInEmail ? (
                      <p className="text-xs text-ink/90 break-all">
                        বর্তমান অ্যাকাউন্ট: <span className="font-semibold">{signedInEmail}</span>
                      </p>
                    ) : null}
                    <p className="text-xs leading-relaxed text-muted">
                      এই অ্যাডমিন ডেস্কটি শুধুমাত্র পুনর্মিলনী কমিটির জন্য সংরক্ষিত। আপনার ডিজিটাল
                      পাস দেখতে, তথ্য আপডেট করতে এবং ভোট দিতে মূল পুনর্মিলনী পোর্টালে ফিরে যান।
                    </p>
                  </div>
                </div>
              </div>

              {feedback ? (
                <div
                  role="alert"
                  className="rounded-xl border border-[#E5C9C5] bg-[#FDF4F3] px-3.5 py-2.5 text-xs text-danger"
                >
                  {feedback.message}
                </div>
              ) : null}

              <div className="space-y-2.5 pt-1">
                <Link
                  href="/"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald px-4 py-3 text-sm font-semibold text-paper shadow-paper transition-colors hover:bg-emerald-deep"
                >
                  <HomeIcon size={16} />
                  <span>পুনর্মিলনী পোর্টালে ফিরে যান</span>
                </Link>
                <button
                  type="button"
                  onClick={() => void handleSignOutClick()}
                  disabled={busy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-linen px-4 py-2.5 text-sm font-semibold text-emerald-deep transition-colors hover:border-brass hover:bg-brass-soft disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <SignOutIcon size={16} />
                  <span>
                    {signOutLoading ? 'সাইন আউট হচ্ছে...' : 'অন্য অ্যাকাউন্টে সাইন ইন করুন'}
                  </span>
                </button>
              </div>
            </div>
          ) : isSignedInNonAnon ? (
            <div className="space-y-4">
              <div
                role="alert"
                className="rounded-xl border border-[#E5C9C5] bg-[#FDF4F3] p-4 text-left"
              >
                <div className="flex items-start gap-3">
                  <AlertIcon size={18} className="mt-0.5 shrink-0 text-danger" />
                  <div className="min-w-0 space-y-1.5 text-sm">
                    <h2 className="font-semibold text-danger">
                      {isUnverifiedMatchedAdmin
                        ? 'ইমেইল ভেরিফিকেশন প্রয়োজন'
                        : 'অনুমোদনহীন অ্যাকাউন্ট'}
                    </h2>
                    {signedInEmail ? (
                      <p className="text-xs text-ink/90 break-all">
                        সাইন ইন করা অ্যাকাউন্ট: <span className="font-semibold">{signedInEmail}</span>
                      </p>
                    ) : null}
                    {isUnverifiedMatchedAdmin ? (
                      <p className="text-xs leading-relaxed text-muted">
                        শিক্ষার্থীদের ব্যক্তিগত যোগাযোগের তথ্য দেখার আগে আপনার ইমেইল ভেরিফাই করা
                        প্রয়োজন। সবচেয়ে সহজ উপায় হলো সাইন আউট করে{' '}
                        <span className="font-semibold text-ink">Google দিয়ে সাইন ইন করুন</span>{' '}
                        ব্যবহার করা অথবা নিচে ভেরিফিকেশন লিংক পাঠিয়ে নিশ্চিত করা।
                      </p>
                    ) : (
                      <p className="text-xs leading-relaxed text-muted">
                        এই অ্যাকাউন্টটির অ্যাডমিন অনুমোদন নেই। অনুগ্রহ করে অনুমোদিত অ্যাডমিন
                        অ্যাকাউন্ট দিয়ে সাইন ইন করুন।
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {verifySent ? (
                <div className="flex items-start gap-2 rounded-xl border border-[#C6DDD4] bg-emerald-soft px-3.5 py-2.5 text-xs text-emerald-deep">
                  <CheckIcon size={15} className="mt-0.5 shrink-0 text-success" />
                  <span>
                    আপনার ইনবক্সে ভেরিফিকেশন লিংক পাঠানো হয়েছে। লিংকটি ক্লিক করার পর নিচের{' '}
                    <strong>ভেরিফিকেশন আবার যাচাই করুন</strong> বাটনে ক্লিক করুন।
                  </span>
                </div>
              ) : null}

              {feedback ? (
                <div
                  role="alert"
                  className="rounded-xl border border-[#E5C9C5] bg-[#FDF4F3] px-3.5 py-2.5 text-xs text-danger"
                >
                  {feedback.message}
                </div>
              ) : null}

              <div className="space-y-2.5 pt-1">
                {isUnverifiedMatchedAdmin ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleSendVerification()}
                      disabled={busy}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-linen px-4 py-2.5 text-sm font-semibold text-emerald-deep transition-colors hover:border-brass hover:bg-brass-soft disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <MailIcon size={16} />
                      <span>
                        {verifyLoading ? 'লিংক পাঠানো হচ্ছে...' : 'ভেরিফিকেশন লিংক পাঠান'}
                      </span>
                    </button>
                    {onReloadUser ? (
                      <button
                        type="button"
                        onClick={() => void handleReloadVerification()}
                        disabled={busy}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald/25 bg-emerald-soft px-4 py-2.5 text-sm font-semibold text-emerald transition-colors hover:bg-emerald hover:text-paper disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <CheckIcon size={16} />
                        <span>
                          {reloadLoading ? 'যাচাই করা হচ্ছে...' : 'ভেরিফিকেশন আবার যাচাই করুন'}
                        </span>
                      </button>
                    ) : null}
                  </>
                ) : null}

                <button
                  type="button"
                  onClick={() => void handleSignOutClick()}
                  disabled={busy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald px-4 py-3 text-sm font-semibold text-paper transition-colors hover:bg-emerald-deep disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <SignOutIcon size={16} />
                  <span>
                    {signOutLoading
                      ? 'সাইন আউট হচ্ছে...'
                      : isUnverifiedMatchedAdmin
                        ? 'সাইন আউট করে Google দিয়ে প্রবেশ করুন'
                        : 'সাইন আউট করুন'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                disabled={busy}
                className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl bg-emerald px-4 py-3 text-sm font-semibold text-paper shadow-paper transition-colors hover:bg-emerald-deep disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-paper">
                  <GoogleMark />
                </span>
                <span>
                  {googleLoading ? 'Google সাইন-ইন খোলা হচ্ছে...' : 'Google দিয়ে সাইন ইন করুন'}
                </span>
              </button>

              <p className="text-center text-[11px] text-muted">
                Google সাইন-ইনে ইমেইল ভেরিফিকেশন স্বয়ংক্রিয়ভাবে সম্পন্ন হয়।
              </p>

              <div className="relative flex items-center py-1">
                <div className="grow border-t border-line" />
                <span className="shrink-0 px-3 text-[11px] font-medium text-muted">
                  অথবা ইমেইল ও পাসওয়ার্ড
                </span>
                <div className="grow border-t border-line" />
              </div>

              <form onSubmit={handleFormSubmit} noValidate className="space-y-3.5">
                <div>
                  <label
                    htmlFor="admin-email"
                    className="mb-1.5 block text-xs font-semibold text-ink"
                  >
                    অ্যাডমিন ইমেইল
                  </label>
                  <div className="relative">
                    <MailIcon
                      size={16}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                      id="admin-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onKeyDown={handleInputKeyDown}
                      placeholder="admin@example.com"
                      className="w-full rounded-xl border border-line bg-ivory py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-brass focus:bg-paper focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="mb-1.5 block text-xs font-semibold text-ink"
                  >
                    পাসওয়ার্ড
                  </label>
                  <div className="relative">
                    <LockIcon
                      size={16}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={handleInputKeyDown}
                      placeholder="পাসওয়ার্ড লিখুন"
                      className="w-full rounded-xl border border-line bg-ivory py-2.5 pl-9 pr-10 text-sm text-ink placeholder:text-muted/70 focus:border-brass focus:bg-paper focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-emerald"
                    >
                      {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-linen px-4 py-2.5 text-sm font-semibold text-emerald-deep transition-colors hover:border-brass hover:bg-brass-soft disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <LockIcon size={15} />
                  <span>
                    {emailLoading ? 'সাইন ইন হচ্ছে...' : 'ইমেইল দিয়ে সাইন ইন করুন'}
                  </span>
                </button>
              </form>

              {activeFeedback ? (
                <div role="alert" className="space-y-2.5">
                  <div className="flex items-start gap-2.5 rounded-xl border border-[#E5C9C5] bg-[#FDF4F3] p-3 text-xs text-danger">
                    <AlertIcon size={16} className="mt-0.5 shrink-0" />
                    <div className="space-y-0.5">
                      <p className="font-semibold">{activeFeedback.message}</p>
                      {activeFeedback.code ? (
                        <p className="text-[11px] opacity-80 tabular-nums">
                          কোড: {activeFeedback.code}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {activeFeedback.showSetupTip ? (
                    <div className="rounded-xl border border-[#E5D3B3] bg-brass-soft p-3.5 text-xs text-ink space-y-1.5">
                      <p className="font-semibold text-brass-ink">
                        Firebase সেটআপ নির্দেশনা (প্রজেক্ট: brgm2007)
                      </p>
                      {activeFeedback.code === 'auth/unauthorized-domain' ||
                      activeFeedback.message.includes('auth/unauthorized-domain') ? (
                        <p className="leading-relaxed text-muted">
                          Firebase Console → <strong className="text-ink">Authentication</strong> →{' '}
                          <strong className="text-ink">Settings</strong> →{' '}
                          <strong className="text-ink">Authorized domains</strong>-এ গিয়ে{' '}
                          <code className="rounded bg-paper px-1 py-0.5 text-emerald-deep">
                            brgm.vercel.app
                          </code>{' '}
                          (এবং প্রয়োজনে আপনার লোকাল বা প্রিভিউ ডোমেইন) যুক্ত করুন।
                        </p>
                      ) : (
                        <p className="leading-relaxed text-muted">
                          Firebase Console → <strong className="text-ink">Authentication</strong> →{' '}
                          <strong className="text-ink">Sign-in method</strong> থেকে{' '}
                          <strong className="text-ink">Google</strong> চালু করুন (Anonymous Auth
                          প্রয়োজন নেই)।
                        </p>
                      )}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
        </section>

        <p className="mt-5 text-center text-[11px] text-muted">
          কঠোর গোপনীয়তা নীতি: শিক্ষার্থীদের মোবাইল নম্বর, ইমেইল ও ঠিকানা পাবলিক পেজে কখনো প্রদর্শিত হয় না।
        </p>
      </div>
    </main>
  );
}
