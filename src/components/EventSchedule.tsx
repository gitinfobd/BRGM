const SCHEDULE_STEPS = [
  {
    number: '০১',
    time: 'সকাল ৯:০০',
    title: 'অভ্যর্থনা ও QR পাস যাচাই',
    detail:
      'আগত সকল প্রাক্তন ছাত্রীকে উষ্ণ অভ্যর্থনা, ডিজিটাল QR পাস স্ক্যান করে উপস্থিতি নিশ্চিতকরণ এবং শুভেচ্ছা উপহার সংগ্রহ।',
  },
  {
    number: '০২',
    time: 'সকাল ১০:৩০',
    title: 'উদ্বোধনী ও স্মৃতিচারণ',
    detail:
      'পবিত্র কুরআন তিলাওয়াত, সম্মানিত শিক্ষকমণ্ডলীর দিকনির্দেশনা এবং দাখিল ২০০৭ থেকে ২০২৭ ব্যাচের প্রাক্তন ছাত্রীদের হৃদয়ছোঁয়া স্মৃতিচারণ।',
  },
  {
    number: '০৩',
    time: 'দুপুর ১:১৫',
    title: 'মধ্যাহ্নভোজ ও ব্যাচ-ভিত্তিক ফটোসেশন',
    detail:
      'নামাজের বিরতি ও মধ্যাহ্নভোজের পর প্রতিটি ব্যাচের আলাদা ফটোসেশন এবং সবার সম্মিলিত স্মারক গ্রুপ ছবি।',
  },
  {
    number: '০৪',
    time: 'বিকেল ৩:৩০',
    title: 'সাংস্কৃতিক পর্ব ও বিদায়',
    detail:
      'হামদ ও নাত, কবিতা আবৃত্তি, কুইজ ও খেলাধুলা, পুরস্কার বিতরণী এবং আগামী দিনের বন্ধন অটুট রাখার প্রত্যয়ে বিদায় অনুষ্ঠান।',
  },
] as const;

export default function EventSchedule() {
  return (
    <section
      id="schedule"
      aria-labelledby="event-schedule-heading"
      className="scroll-mt-24 border-t border-line/80 bg-ivory py-14 sm:py-20"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-bn text-[12px] font-semibold tracking-[0.06em] text-brass-ink">
            অনুষ্ঠানসূচি (সম্ভাব্য রূপরেখা)
          </p>
          <h2
            id="event-schedule-heading"
            className="mt-2 font-bn-display text-[30px] sm:text-[40px] font-bold leading-[1.15] text-emerald [text-wrap:balance]"
          >
            পুনর্মিলনীর দিনের পরিকল্পনা
          </h2>
          <p className="mt-2 font-bn text-[15px] leading-[1.65] text-muted">
            সকাল থেকে বিকেল পর্যন্ত স্মৃতিময় একটি দিন — চূড়ান্ত সময়সূচি ও স্থান সবার মতামত ও
            কমিটির সিদ্ধান্ত অনুযায়ী হালনাগাদ করা হবে।
          </p>
        </div>

        <ol className="mt-10 divide-y divide-brass/35 border-y border-brass/35">
          {SCHEDULE_STEPS.map((step) => (
            <li
              key={step.number}
              className="grid grid-cols-1 gap-3 py-6 sm:grid-cols-12 sm:items-baseline sm:gap-6 sm:py-7"
            >
              <div className="flex items-baseline gap-4 sm:col-span-3">
                <span className="font-bn-display text-[32px] sm:text-[38px] font-bold leading-none text-brass-ink tabular-nums">
                  {step.number}
                </span>
                <span className="font-bn text-[13px] font-semibold text-muted">
                  {step.time}
                </span>
              </div>
              <div className="sm:col-span-9">
                <h3 className="font-bn-display text-[22px] sm:text-[25px] font-semibold leading-snug text-emerald">
                  {step.title}
                </h3>
                <p className="mt-1.5 font-bn text-[15px] leading-[1.7] text-ink/85">
                  {step.detail}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
