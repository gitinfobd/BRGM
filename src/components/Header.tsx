'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRightIcon, CloseIcon, MenuIcon, SignOutIcon } from '@/components/Icons';
import { sanitizeHttpsUrl } from '@/types/reunion';

export interface PortalAuthUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

interface HeaderProps {
  hasRegistration?: boolean;
  authUser?: PortalAuthUser | null;
  isAdmin?: boolean;
  authLoading?: boolean;
  onNavigate?: (sectionId: string) => void;
  onSignInGoogle?: () => Promise<void>;
  onSignOut?: () => Promise<void>;
}

const NAV_ITEMS = [
  { label: 'রেজিস্ট্রেশন', sub: 'Register', href: '#register', id: 'register' },
  { label: 'ভোট ও প্রস্তাব', sub: 'Vote', href: '#vote', id: 'vote' },
  { label: 'ব্যাচ ওয়াল', sub: 'Batches', href: '#batches', id: 'batches' },
] as const;

function GoogleGMark() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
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
        d="M5.27 14.29A7.19 7.19 0 0 1 4.9 12c0-.8.14-1.57.37-2.29V6.62H1.29A11.98 11.98 0 0 0 0 12c0 1.92.46 3.74 1.29 5.38l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
      />
    </svg>
  );
}

function getShortName(user: PortalAuthUser): string {
  const name = (user.displayName ?? '').trim();
  if (name.length > 0) {
    return name.split(/\s+/)[0].slice(0, 14);
  }
  const email = (user.email ?? '').trim();
  if (email.length > 0) {
    return email.split('@')[0].slice(0, 14);
  }
  return 'ছাত্রী';
}

function UserAvatar({ user }: { user: PortalAuthUser }) {
  const [imgFailed, setImgFailed] = useState(false);
  const safePhoto = sanitizeHttpsUrl(user.photoURL);
  const initial = (getShortName(user).charAt(0) || 'ছ').toUpperCase();

  if (safePhoto && !imgFailed) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={safePhoto}
        alt=""
        width={28}
        height={28}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="h-7 w-7 shrink-0 rounded-full border border-brass/50 object-cover"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brass/50 bg-emerald-soft font-bn text-[12px] font-bold text-emerald"
    >
      {initial}
    </span>
  );
}

export default function Header({
  hasRegistration = false,
  authUser = null,
  isAdmin = false,
  authLoading = false,
  onNavigate,
  onSignInGoogle,
  onSignOut,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleAnchorClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    sectionId: string,
  ) => {
    setMenuOpen(false);
    if (onNavigate) {
      event.preventDefault();
      onNavigate(sectionId);
    }
  };

  const handleLoginClick = () => {
    setMenuOpen(false);
    if (onSignInGoogle) {
      void onSignInGoogle();
    }
  };

  const handleLogoutClick = () => {
    setMenuOpen(false);
    if (onSignOut) {
      void onSignOut();
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-line/90 bg-ivory/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3 lg:px-8">
        <Link
          href="/"
          className="group flex min-w-0 items-center gap-2.5 sm:gap-3.5 focus-visible:rounded-md"
          aria-label="বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনী — মূল পাতা"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-paper p-1 ring-1 ring-brass/65 shadow-paper transition-transform duration-300 group-hover:scale-[1.03] sm:h-11 sm:w-11">
            <Image
              src="/images/brgm-logo.png"
              alt="বেগম রোকেয়া গার্লস মাদ্রাসার লোগো"
              width={44}
              height={44}
              priority
              className="h-full w-full object-contain"
            />
          </span>

          <span className="flex min-w-0 flex-col">
            <span className="font-display text-[13px] min-[390px]:text-[14px] sm:text-[17px] lg:text-[18px] font-semibold uppercase leading-[1.08] tracking-[0.045em] sm:tracking-[0.065em] text-emerald [text-wrap:balance]">
              BEGOM ROKEYA GIRLS MADRASAH REUNION
            </span>
            <span className="mt-0.5 font-bn text-[11px] sm:text-[12px] font-medium leading-snug text-muted">
              <span className="sm:hidden">বেগম রোকেয়া গার্লস মাদ্রাসা · ২০০৭–২০২৭</span>
              <span className="hidden sm:inline">
                বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনী · দাখিল ২০০৭–২০২৭
              </span>
            </span>
          </span>
        </Link>

        {/* Desktop navigation + Smart Auto-Detect Auth Control */}
        <nav
          aria-label="প্রধান নেভিগেশন"
          className="hidden shrink-0 items-center gap-1 lg:flex"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={item.href}
              onClick={(event) => handleAnchorClick(event, item.id)}
              className="rounded-md px-2.5 py-2 font-bn text-[14px] font-medium text-ink transition-colors hover:bg-linen hover:text-emerald active:scale-[0.98]"
            >
              {item.id === 'register' && hasRegistration ? 'আমার পাস' : item.label}
            </a>
          ))}

          <span className="mx-1.5 h-5 w-px bg-line" aria-hidden="true" />

          {authUser ? (
            isAdmin ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-full border border-brass bg-brass-soft px-3.5 py-1.5 font-bn text-[13px] font-semibold text-brass-ink transition-colors hover:bg-emerald hover:text-paper hover:border-emerald active:scale-[0.98]"
                >
                  <span>অ্যাডমিন প্যানেল</span>
                  <ArrowRightIcon size={14} />
                </Link>
                <span className="rounded-full bg-emerald px-2 py-0.5 font-bn text-[10px] font-semibold text-[#F5E3BC]">
                  অ্যাডমিন
                </span>
                <button
                  type="button"
                  onClick={handleLogoutClick}
                  aria-label="লগআউট"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 font-bn text-[12px] font-medium text-muted transition-colors hover:bg-linen hover:text-danger active:scale-[0.97]"
                >
                  <SignOutIcon size={14} />
                  <span>লগআউট</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-line bg-paper py-1 pl-1 pr-3 shadow-paper">
                  <UserAvatar key={authUser.photoURL ?? authUser.uid} user={authUser} />
                  <span className="font-bn text-[13px] font-semibold text-emerald">
                    {getShortName(authUser)}
                  </span>
                  <span
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-soft px-1.5 py-0.5 font-bn text-[10px] font-semibold text-success"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
                    ছাত্রী
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogoutClick}
                  aria-label="লগআউট"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 font-bn text-[12px] font-medium text-muted transition-colors hover:bg-linen hover:text-danger active:scale-[0.97]"
                >
                  <SignOutIcon size={14} />
                  <span>লগআউট</span>
                </button>
              </div>
            )
          ) : (
            <button
              type="button"
              disabled={authLoading}
              onClick={handleLoginClick}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-emerald/45 bg-paper px-3.5 py-1.5 font-bn text-[13px] font-semibold text-emerald shadow-paper transition-colors hover:border-emerald hover:bg-emerald-soft disabled:opacity-60 active:scale-[0.98]"
            >
              <GoogleGMark />
              <span>{authLoading ? 'সংযোগ হচ্ছে...' : 'Google দিয়ে লগইন'}</span>
            </button>
          )}
        </nav>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="mobile-primary-nav"
          aria-label={menuOpen ? 'মেনু বন্ধ করুন' : 'মেনু খুলুন'}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line bg-paper text-emerald transition-colors hover:bg-linen active:scale-[0.97] lg:hidden"
        >
          {menuOpen ? <CloseIcon size={20} /> : <MenuIcon size={20} />}
        </button>
      </div>

      {/* Collapsible mobile drawer */}
      {menuOpen ? (
        <nav
          id="mobile-primary-nav"
          aria-label="মোবাইল নেভিগেশন"
          className="border-t border-line bg-paper/98 px-4 pb-4 pt-2 shadow-paper lg:hidden"
        >
          <ul className="divide-y divide-line/70">
            {NAV_ITEMS.map((item) => (
              <li key={item.id}>
                <a
                  href={item.href}
                  onClick={(event) => handleAnchorClick(event, item.id)}
                  className="flex items-center justify-between py-3 font-bn text-[16px] font-medium text-ink transition-colors hover:text-emerald active:scale-[0.99]"
                >
                  <span>
                    {item.id === 'register' && hasRegistration ? 'আমার পাস' : item.label}
                  </span>
                  <span className="text-[11px] font-medium tracking-[0.04em] text-muted">
                    {item.id === 'register' && hasRegistration ? 'My Pass' : item.sub}
                  </span>
                </a>
              </li>
            ))}

            <li className="pt-3">
              {authUser ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-ivory p-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <UserAvatar key={authUser.photoURL ?? authUser.uid} user={authUser} />
                      <div className="min-w-0">
                        <p className="truncate font-bn text-[14px] font-semibold text-emerald">
                          {authUser.displayName ?? getShortName(authUser)}
                        </p>
                        <p className="font-bn text-[11px] text-muted">
                          {isAdmin ? 'অ্যাডমিন অ্যাকাউন্ট' : 'ছাত্রী অ্যাকাউন্ট'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 font-bn text-[11px] font-semibold ${
                        isAdmin
                          ? 'bg-brass-soft text-brass-ink border border-brass/50'
                          : 'bg-emerald-soft text-success'
                      }`}
                    >
                      {isAdmin ? 'অ্যাডমিন' : 'ছাত্রী'}
                    </span>
                  </div>

                  {isAdmin ? (
                    <Link
                      href="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-brass bg-brass-soft px-4 py-2.5 font-bn text-[14px] font-semibold text-brass-ink transition-colors hover:bg-emerald hover:text-paper"
                    >
                      <span>অ্যাডমিন প্যানেল</span>
                      <ArrowRightIcon size={15} />
                    </Link>
                  ) : null}

                  <button
                    type="button"
                    onClick={handleLogoutClick}
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md border border-line bg-paper px-4 py-2 font-bn text-[14px] font-semibold text-danger transition-colors hover:bg-danger/5"
                  >
                    <SignOutIcon size={15} />
                    <span>লগআউট করুন</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleLoginClick}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-md border border-emerald/50 bg-emerald-soft/60 px-4 py-2.5 font-bn text-[15px] font-semibold text-emerald transition-colors hover:bg-emerald-soft disabled:opacity-60"
                >
                  <GoogleGMark />
                  <span>{authLoading ? 'সংযোগ হচ্ছে...' : 'Google দিয়ে লগইন'}</span>
                </button>
              )}
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  );
}
