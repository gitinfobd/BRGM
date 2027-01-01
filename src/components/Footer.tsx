import Image from 'next/image';
import Link from 'next/link';
import { LockIcon } from '@/components/Icons';

export default function Footer() {
  return (
    <footer className="border-t border-line bg-emerald-deep text-paper">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-md">
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-paper p-1.5 ring-1 ring-[#E6C98C]/75">
                <Image
                  src="/images/brgm-logo.png"
                  alt="বেগম রোকেয়া গার্লস মাদ্রাসার লোগো"
                  width={48}
                  height={48}
                  className="h-full w-full object-contain"
                />
              </span>
              <div>
                <p className="font-display text-[17px] font-semibold uppercase leading-tight tracking-[0.065em] text-paper">
                  BEGOM ROKEYA GIRLS MADRASAH REUNION
                </p>
                <p className="mt-0.5 font-bn text-[13px] text-[#E6C98C]">
                  বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনী · দাখিল ২০০৭–২০২৭
                </p>
              </div>
            </div>
            <p className="mt-4 inline-flex items-start gap-2 font-bn text-[13px] leading-[1.6] text-paper/85">
              <LockIcon size={15} className="mt-0.5 shrink-0 text-[#E6C98C]" />
              <span>
                সবার তালিকা ও ভোট স্বচ্ছভাবে দৃশ্যমান — শুধুমাত্র মোবাইল নম্বর ও ইমেইল সম্পূর্ণ
                গোপন থাকে।
              </span>
            </p>
          </div>

          <nav aria-label="ফুটার নেভিগেশন" className="flex flex-wrap gap-x-6 gap-y-3 font-bn text-[14px]">
            <a href="#register" className="text-paper/90 transition-colors hover:text-[#F0D6A0]">
              রেজিস্ট্রেশন
            </a>
            <a href="#vote" className="text-paper/90 transition-colors hover:text-[#F0D6A0]">
              ভোট ও প্রস্তাব
            </a>
            <a href="#batches" className="text-paper/90 transition-colors hover:text-[#F0D6A0]">
              ব্যাচ ওয়াল
            </a>
            <a href="#schedule" className="text-paper/90 transition-colors hover:text-[#F0D6A0]">
              অনুষ্ঠানসূচি
            </a>
            <Link href="/admin" className="text-paper/65 transition-colors hover:text-[#F0D6A0]">
              অ্যাডমিন প্যানেল
            </Link>
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-paper/15 pt-5 font-bn text-[12px] text-paper/75 sm:flex-row sm:items-center sm:justify-between">
          <p className="tabular-nums">
            &copy; {new Date().getFullYear()} বেগম রোকেয়া গার্লস মাদ্রাসা প্রাক্তন ছাত্রী
            পুনর্মিলনী কমিটি।
          </p>
          <p>দাখিল ব্যাচ ২০০৭–২০২৭ · স্মৃতির প্রাঙ্গণ</p>
        </div>
      </div>
    </footer>
  );
}
