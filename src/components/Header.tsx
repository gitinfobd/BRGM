'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { CloseIcon, MenuIcon } from '@/components/Icons';

interface HeaderProps {
  hasRegistration?: boolean;
  onNavigate?: (sectionId: string) => void;
}

const NAV_ITEMS = [
  { label: 'রেজিস্ট্রেশন', sub: 'Register', href: '#register', id: 'register' },
  { label: 'ভোট ও প্রস্তাব', sub: 'Vote', href: '#vote', id: 'vote' },
  { label: 'ব্যাচ ওয়াল', sub: 'Batches', href: '#batches', id: 'batches' },
] as const;

export default function Header({ hasRegistration = false, onNavigate }: HeaderProps) {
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

  return (
    <header className="sticky top-0 z-50 border-b border-line/90 bg-ivory/94 backdrop-blur-md">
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
            <span className="font-display text-[13px] min-[390px]:text-[14px] sm:text-[17px] lg:text-[19px] font-semibold uppercase leading-[1.08] tracking-[0.05em] sm:tracking-[0.075em] text-emerald [text-wrap:balance]">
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

        {/* Desktop navigation */}
        <nav
          aria-label="প্রধান নেভিগেশন"
          className="hidden shrink-0 items-center gap-1 md:flex"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={item.href}
              onClick={(event) => handleAnchorClick(event, item.id)}
              className="rounded-md px-3 py-2 font-bn text-[14px] font-medium text-ink transition-colors hover:bg-linen hover:text-emerald active:scale-[0.98]"
            >
              {item.id === 'register' && hasRegistration ? 'আমার পাস' : item.label}
            </a>
          ))}
          <span className="mx-2 h-4 w-px bg-line" aria-hidden="true" />
          <Link
            href="/admin"
            className="rounded-full border border-line bg-paper px-3.5 py-1.5 font-bn text-[13px] font-semibold text-emerald transition-colors hover:border-brass/70 hover:bg-brass-soft active:scale-[0.98]"
          >
            অ্যাডমিন
          </Link>
        </nav>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="mobile-primary-nav"
          aria-label={menuOpen ? 'মেনু বন্ধ করুন' : 'মেনু খুলুন'}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line bg-paper text-emerald transition-colors hover:bg-linen active:scale-[0.97] md:hidden"
        >
          {menuOpen ? <CloseIcon size={20} /> : <MenuIcon size={20} />}
        </button>
      </div>

      {/* Collapsible mobile drawer */}
      {menuOpen ? (
        <nav
          id="mobile-primary-nav"
          aria-label="মোবাইল নেভিগেশন"
          className="border-t border-line bg-paper/98 px-4 pb-4 pt-2 shadow-paper md:hidden"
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
            <li>
              <Link
                href="/admin"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-between py-3 font-bn text-[16px] font-semibold text-emerald transition-colors hover:text-brass-ink active:scale-[0.99]"
              >
                <span>অ্যাডমিন</span>
                <span className="text-[12px] font-normal text-muted">কমিটি পোর্টাল</span>
              </Link>
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  );
}
