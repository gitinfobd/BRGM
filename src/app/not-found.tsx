import Image from 'next/image';
import Link from 'next/link';
import { ArrowRightIcon } from '@/components/Icons';

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="flex min-h-dvh flex-col items-center justify-center bg-ivory px-6 py-20 text-center"
    >
      <div className="w-full max-w-md rounded-2xl border border-line bg-paper p-8 shadow-card sm:p-10">
        <div className="mb-6 flex justify-center">
          <div className="flex h-24 w-24 items-center justify-center rounded-full border border-brass/50 bg-ivory p-2 shadow-paper">
            <Image
              src="/images/brgm-logo.png"
              alt="বেগম রোকেয়া গার্লস মাদ্রাসা লোগো"
              width={80}
              height={80}
              className="h-20 w-20 object-contain"
              priority
            />
          </div>
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brass-ink">
          দাখিল ২০০৭–২০২৭ · পুনর্মিলনী
        </p>
        <h1 className="mt-3 font-bn-display text-3xl font-semibold text-emerald sm:text-4xl">
          পাতাটি খুঁজে পাওয়া যায়নি
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          আপনি যে পাতাটি খুঁজছেন সেটি হয়তো সরানো হয়েছে অথবা বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনী
          পোর্টালে নেই।
        </p>
        <div className="heirloom-rule my-6" />
        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald px-5 py-3 text-sm font-semibold text-paper transition-colors hover:bg-emerald-deep"
        >
          <span>মূল পাতায় ফিরে যান</span>
          <ArrowRightIcon size={16} />
        </Link>
      </div>
    </main>
  );
}
