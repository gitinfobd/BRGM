'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import QRCode from 'qrcode';
import {
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  EditIcon,
  ShareIcon,
  ShieldIcon,
} from '@/components/Icons';
import {
  formatTimestamp,
  toBengaliDigits,
  type StudentRegistration,
} from '@/types/reunion';

interface ReunionPassCardProps {
  registration: StudentRegistration;
  onEdit: () => void;
  onScrollToVote: () => void;
}

function buildQrPayload(reg: StudentRegistration): string {
  return `BRGM|${reg.registrationCode}|Batch-${reg.batch}|${reg.fullName}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    let settled = false;
    const finish = (result: HTMLImageElement | null) => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timeoutId);
        resolve(result);
      }
    };
    const timeoutId = window.setTimeout(() => finish(null), 3500);
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = src;
  });
}

function drawCornerFlourish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sx: number,
  sy: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = '#E6C98C';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, 34);
  ctx.lineTo(0, 0);
  ctx.lineTo(34, 0);
  ctx.stroke();

  ctx.fillStyle = '#E6C98C';
  ctx.beginPath();
  ctx.arc(10, 10, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function fitTextSingleLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  initialSize: number,
  minSize: number,
  fontWeight: string,
  fontFamily: string,
): number {
  let size = initialSize;
  while (size > minSize) {
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
    if (ctx.measureText(text).width <= maxWidth) {
      return size;
    }
    size -= 2;
  }
  return minSize;
}

async function renderPassPng(
  registration: StudentRegistration,
  qrDataUrl: string | null,
): Promise<Blob | null> {
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly with fallback fonts
    }
  }

  let effectiveQrUrl = qrDataUrl;
  if (!effectiveQrUrl) {
    try {
      effectiveQrUrl = await QRCode.toDataURL(buildQrPayload(registration), {
        width: 240,
        margin: 1,
        color: { dark: '#0A2B24', light: '#FFFDF9' },
      });
    } catch {
      effectiveQrUrl = null;
    }
  }

  const [logoImg, qrImg] = await Promise.all([
    loadImageSafe('/images/brgm-logo.png'),
    effectiveQrUrl ? loadImageSafe(effectiveQrUrl) : Promise.resolve(null),
  ]);

  const width = 1200;
  const height = 680;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  // Deep heirloom emerald background gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0F3D34');
  bg.addColorStop(0.55, '#0C322B');
  bg.addColorStop(1, '#08231D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle warm brass halo behind right column
  const glow = ctx.createRadialGradient(990, 290, 24, 990, 290, 340);
  glow.addColorStop(0, 'rgba(216, 180, 116, 0.16)');
  glow.addColorStop(1, 'rgba(216, 180, 116, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Geometric double brass borders
  ctx.strokeStyle = '#C9A159';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  ctx.strokeStyle = 'rgba(230, 201, 140, 0.45)';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(42, 42, width - 84, height - 84);

  // Corner ornaments
  drawCornerFlourish(ctx, 56, 56, 1, 1);
  drawCornerFlourish(ctx, width - 56, 56, -1, 1);
  drawCornerFlourish(ctx, 56, height - 56, 1, -1);
  drawCornerFlourish(ctx, width - 56, height - 56, -1, -1);

  // Vertical divider separating identity & QR verification column
  ctx.strokeStyle = 'rgba(230, 201, 140, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(815, 96);
  ctx.lineTo(815, 568);
  ctx.stroke();

  // Top header with small logo medallion
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(124, 128, 36, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFDF9';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#D8B474';
    ctx.stroke();
    ctx.clip();
    const pad = 7;
    const maxDim = 72 - pad * 2;
    const ratio = Math.min(maxDim / logoImg.naturalWidth, maxDim / logoImg.naturalHeight);
    const drawW = logoImg.naturalWidth * ratio;
    const drawH = logoImg.naturalHeight * ratio;
    ctx.drawImage(logoImg, 124 - drawW / 2, 128 - drawH / 2, drawW, drawH);
    ctx.restore();
  }

  const titleX = logoImg ? 182 : 88;
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#E6C98C';
  ctx.font = '600 15px "Hind Siliguri", system-ui, sans-serif';
  ctx.fillText('ডিজিটাল রিইউনিয়ন QR পাস  ·  OFFICIAL KEEPSAKE PASS', titleX, 88);

  ctx.fillStyle = '#FFFDF9';
  ctx.font = '600 28px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('BEGOM ROKEYA GIRLS MADRASAH REUNION', titleX, 116);

  ctx.fillStyle = 'rgba(255, 253, 249, 0.82)';
  ctx.font = '500 18px "Hind Siliguri", system-ui, sans-serif';
  ctx.fillText('বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনী  ·  দাখিল ২০০৭–২০২৭', titleX, 152);

  // Double horizontal brass divider
  ctx.fillStyle = 'rgba(216, 180, 116, 0.75)';
  ctx.fillRect(88, 200, 690, 1.5);
  ctx.fillStyle = 'rgba(216, 180, 116, 0.32)';
  ctx.fillRect(88, 206, 690, 1);

  // Student identity block
  ctx.fillStyle = '#E6C98C';
  ctx.font = '600 15px "Hind Siliguri", system-ui, sans-serif';
  ctx.fillText('নিবন্ধিত ছাত্রী', 88, 236);

  const safeName = registration.fullName.trim() || 'প্রাক্তন ছাত্রী';
  const nameSize = fitTextSingleLine(
    ctx,
    safeName,
    690,
    54,
    30,
    '700',
    '"Noto Serif Bengali", "Cormorant Garamond", "Hind Siliguri", Georgia, serif',
  );
  ctx.fillStyle = '#FFFDF9';
  ctx.font = `700 ${nameSize}px "Noto Serif Bengali", "Cormorant Garamond", "Hind Siliguri", Georgia, serif`;
  ctx.fillText(safeName, 88, 266);

  const cleanNick = registration.nickName.trim();
  if (cleanNick.length > 0) {
    ctx.fillStyle = '#F3DFB4';
    ctx.font = '500 22px "Hind Siliguri", system-ui, sans-serif';
    ctx.fillText(`ডাকনাম: ${cleanNick}`, 88, 332);
  }

  // Batch & verified pills
  const pillY = cleanNick.length > 0 ? 380 : 356;
  drawRoundedRect(ctx, 88, pillY, 278, 48, 24);
  ctx.fillStyle = 'rgba(230, 201, 140, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(230, 201, 140, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#F3DFB4';
  ctx.font = '600 19px "Hind Siliguri", system-ui, sans-serif';
  ctx.fillText(
    `Dakhil ${registration.batch}  ·  দাখিল ${toBengaliDigits(registration.batch)}`,
    112,
    pillY + 11,
  );

  drawRoundedRect(ctx, 382, pillY, 210, 48, 24);
  ctx.fillStyle = 'rgba(21, 109, 82, 0.45)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 210, 178, 0.58)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#E8F7F0';
  ctx.font = '600 17px "Hind Siliguri", system-ui, sans-serif';
  ctx.fillText('✓  নিবন্ধন সম্পন্ন', 416, pillY + 12);

  if (registration.occupation.trim().length > 0) {
    ctx.fillStyle = 'rgba(255, 253, 249, 0.8)';
    ctx.font = '500 18px "Hind Siliguri", system-ui, sans-serif';
    ctx.fillText(registration.occupation.trim().slice(0, 60), 88, pillY + 62);
  }

  // Registration code box
  ctx.fillStyle = '#E6C98C';
  ctx.font = '600 14px "Hind Siliguri", system-ui, sans-serif';
  ctx.fillText('রেজিস্ট্রেশন কোড', 88, 498);

  ctx.fillStyle = '#FFFDF9';
  ctx.font = '700 32px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  ctx.fillText(registration.registrationCode || `BRGM-${registration.batch}`, 88, 524);

  // Right column — REAL Scannable QR Code inside ivory frame
  const qrSize = 228;
  const qrX = 990 - qrSize / 2;
  const qrY = 148;
  drawRoundedRect(ctx, qrX - 18, qrY - 18, qrSize + 36, qrSize + 36, 18);
  ctx.fillStyle = '#FFFDF9';
  ctx.fill();
  ctx.strokeStyle = '#D8B474';
  ctx.lineWidth = 3;
  ctx.stroke();

  if (qrImg) {
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0A2B24';
    ctx.font = '700 18px ui-monospace, monospace';
    ctx.fillText(registration.registrationCode, 990, qrY + qrSize / 2);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F5E3BC';
  ctx.font = '600 17px "Hind Siliguri", system-ui, sans-serif';
  ctx.fillText('অনুষ্ঠানের দিন স্ক্যান করুন', 990, qrY + qrSize + 34);

  ctx.fillStyle = '#E6C98C';
  ctx.font = 'italic 600 20px "Noto Serif Bengali", Georgia, serif';
  ctx.fillText('একুশটি ব্যাচ, এক প্রাঙ্গণে', 990, qrY + qrSize + 68);

  ctx.fillStyle = 'rgba(255, 253, 249, 0.78)';
  ctx.font = '500 14px "Hind Siliguri", system-ui, sans-serif';
  ctx.fillText(`ইস্যু: ${formatTimestamp(registration.createdAt, 'আজ')}`, 990, qrY + qrSize + 104);

  // Footer strip
  ctx.textAlign = 'left';
  ctx.strokeStyle = 'rgba(230, 201, 140, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(88, 594);
  ctx.lineTo(width - 88, 594);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 253, 249, 0.75)';
  ctx.font = '500 15px "Hind Siliguri", system-ui, sans-serif';
  ctx.fillText('মোবাইল নম্বর ও ইমেইল সম্পূর্ণ গোপন রাখা হয়।', 88, 610);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#E6C98C';
  ctx.font = '600 16px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('brgm.vercel.app', width - 88, 610);

  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 1.0);
  });
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(temp);
    return ok;
  }
}

export default function ReunionPassCard({
  registration,
  onEdit,
  onScrollToVote,
}: ReunionPassCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const cleanNick = registration.nickName.trim();
  const qrPayload = useMemo(() => buildQrPayload(registration), [registration]);

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(qrPayload, {
      width: 220,
      margin: 1,
      color: { dark: '#0A2B24', light: '#FFFDF9' },
    })
      .then((url) => {
        if (active) {
          setQrDataUrl(url);
        }
      })
      .catch(() => {
        if (active) {
          setQrDataUrl(null);
        }
      });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  const portalUrl = 'https://brgm.vercel.app';
  const whatsappInviteUrl = useMemo(() => {
    const text = `বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনীতে (দাখিল ২০০৭–২০২৭) আমি রেজিস্ট্রেশন করেছি! ব্যাচ ${registration.batch}-এর সব বান্ধবী, এখনই যুক্ত হয়ে নিজের QR পাস সংগ্রহ করো ও ভোট দাও: ${portalUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }, [registration.batch]);

  const handleCopyCode = async () => {
    if (!registration.registrationCode) {
      return;
    }
    const ok = await copyTextSafe(registration.registrationCode);
    setCopiedCode(ok);
    window.setTimeout(() => setCopiedCode(false), 2200);
  };

  const handleCopyLink = async () => {
    const url = typeof window !== 'undefined' ? window.location.origin : portalUrl;
    const ok = await copyTextSafe(url);
    setCopiedLink(ok);
    window.setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleDownload = async () => {
    if (downloading) {
      return;
    }
    setDownloading(true);
    setDownloadNote(null);
    try {
      const blob = await renderPassPng(registration, qrDataUrl);
      if (!blob) {
        setDownloadNote('এই ব্রাউজারে পাস ছবি তৈরি করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `BRGM-Pass-${registration.batch}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1200);
      setDownloadNote(`আপনার ডিভাইসে BRGM-Pass-${registration.batch}.png সংরক্ষণ করা হয়েছে।`);
    } catch {
      setDownloadNote('ডাউনলোড ব্যর্থ হয়েছে — অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Letterpress emerald-and-brass QR keepsake pass */}
      <div className="relative overflow-hidden rounded-xl border border-brass/70 bg-gradient-to-br from-emerald via-[#0C332B] to-emerald-deep p-6 text-paper shadow-elevated sm:p-8 lg:p-10">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-3 h-6 w-6 border-l-2 border-t-2 border-[#E6C98C]/75"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-3 h-6 w-6 border-r-2 border-t-2 border-[#E6C98C]/75"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-3 h-6 w-6 border-b-2 border-l-2 border-[#E6C98C]/75"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 right-3 h-6 w-6 border-b-2 border-r-2 border-[#E6C98C]/75"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-2.5 rounded-lg border border-[#E6C98C]/25"
        />

        <div className="relative grid grid-cols-1 gap-6 md:grid-cols-12 md:items-center">
          <div className="min-w-0 md:col-span-8">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-paper p-1 ring-1 ring-[#E6C98C]/80">
                <Image
                  src="/images/brgm-logo.png"
                  alt="বেগম রোকেয়া গার্লস মাদ্রাসার লোগো"
                  width={44}
                  height={44}
                  className="h-full w-full object-contain"
                />
              </span>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E6C98C]/45 bg-[#0A2B24]/70 px-3 py-1">
                <CheckIcon size={13} className="text-[#9BE2C5]" />
                <span className="font-bn text-[11px] font-semibold text-[#E8F7F0]">
                  নিবন্ধন সম্পন্ন · QR ভেরিফায়েড
                </span>
              </div>
            </div>

            <p className="mt-4 font-display text-[17px] sm:text-[20px] font-semibold uppercase tracking-[0.08em] text-[#E6C98C]">
              BEGOM ROKEYA GIRLS MADRASAH REUNION
            </p>
            <p className="mt-0.5 font-bn text-[13px] text-paper/80">
              বেগম রোকেয়া গার্লস মাদ্রাসা পুনর্মিলনী · দাখিল ২০০৭–২০২৭
            </p>

            <div className="my-4 flex flex-col gap-[3px]" aria-hidden="true">
              <span className="block h-px w-full bg-[#E6C98C]/55" />
              <span className="block h-px w-full bg-[#E6C98C]/20" />
            </div>

            <p className="font-bn text-[12px] font-semibold tracking-[0.04em] text-[#E6C98C]/90">
              ডিজিটাল রিইউনিয়ন স্মারক পাস
            </p>
            <h2 className="mt-1 break-words font-bn-display text-[32px] sm:text-[42px] font-bold leading-[1.12] text-paper">
              {registration.fullName}
              {cleanNick.length > 0 ? (
                <span className="ml-2 font-bn text-[22px] sm:text-[26px] font-medium text-[#F5E3BC]">
                  ({cleanNick})
                </span>
              ) : null}
            </h2>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center rounded-full border border-[#E6C98C]/55 bg-paper/10 px-3.5 py-1 font-bn text-[13px] font-semibold text-[#F5E3BC] tabular-nums">
                দাখিল ব্যাচ {toBengaliDigits(registration.batch)} ({registration.batch})
              </span>
              {registration.tshirtSize ? (
                <span className="inline-flex items-center rounded-full border border-paper/25 bg-[#0A2B24]/60 px-3 py-1 font-bn text-[12px] font-medium text-paper/90">
                  উপহার সাইজ: {registration.tshirtSize}
                </span>
              ) : null}
              {registration.culturalInterest ? (
                <span className="inline-flex items-center rounded-full border border-paper/25 bg-[#0A2B24]/60 px-3 py-1 font-bn text-[12px] font-medium text-paper/90">
                  {registration.culturalInterest}
                </span>
              ) : null}
            </div>

            {/* Monospace registration code + copy button */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <div className="rounded-md border border-[#E6C98C]/35 bg-[#0A2B24]/80 px-4 py-2">
                <p className="font-bn text-[11px] font-semibold text-[#E6C98C]/90">
                  রেজিস্ট্রেশন কোড
                </p>
                <p className="font-mono text-[20px] sm:text-[22px] font-bold tracking-[0.08em] text-paper tabular-nums">
                  {registration.registrationCode}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md border border-[#E6C98C]/45 bg-paper/10 px-3.5 py-2 font-bn text-[13px] font-semibold text-[#F5E3BC] transition-colors hover:bg-paper/20 active:scale-[0.97]"
              >
                {copiedCode ? (
                  <CheckIcon size={15} className="text-[#9BE2C5]" />
                ) : (
                  <CopyIcon size={15} />
                )}
                <span>{copiedCode ? 'কপি হয়েছে' : 'কোড কপি করুন'}</span>
              </button>
            </div>
          </div>

          {/* Real Scannable QR Code Column */}
          <div className="flex flex-col items-start text-left md:col-span-4 md:items-center md:border-l md:border-[#E6C98C]/20 md:pl-6 md:text-center">
            <div className="rounded-xl border-2 border-[#E6C98C]/85 bg-paper p-3 shadow-card">
              {qrDataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={qrDataUrl}
                  alt={`QR পাস কোড ${registration.registrationCode}`}
                  width={156}
                  height={156}
                  className="h-36 w-36 sm:h-40 sm:w-40"
                />
              ) : (
                <div className="flex h-36 w-36 items-center justify-center bg-ivory font-mono text-[12px] text-emerald sm:h-40 sm:w-40">
                  QR তৈরি হচ্ছে...
                </div>
              )}
            </div>
            <p className="mt-3 font-bn text-[13px] font-semibold text-[#F5E3BC]">
              অনুষ্ঠানের দিন প্রবেশপথে স্ক্যান করুন
            </p>
            <p className="mt-1 font-bn text-[11px] text-paper/75">
              ইস্যু: {formatTimestamp(registration.createdAt, 'আজ')}
            </p>
            <p className="mt-1.5 inline-flex items-center gap-1.5 font-bn text-[11px] text-paper/80">
              <ShieldIcon size={13} className="text-[#9BE2C5]" />
              <span>
                {registration.showNamePublicly
                  ? 'ব্যাচ ওয়ালে প্রদর্শিত'
                  : 'প্রাক্তন ছাত্রী হিসেবে গোপন'}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Action bar: Download PNG, WhatsApp Invite, Copy Link, Vote, Edit */}
      <div className="space-y-3 rounded-xl border border-line bg-paper p-4 shadow-paper sm:p-5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownload}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-md bg-emerald px-5 py-2.5 font-bn text-[14px] font-semibold text-paper shadow-paper transition-all hover:bg-emerald-deep disabled:opacity-65 active:scale-[0.98]"
            >
              <DownloadIcon size={16} />
              <span>
                {downloading ? 'QR পাস তৈরি হচ্ছে...' : 'পাস ডাউনলোড করুন (PNG)'}
              </span>
            </button>

            <button
              type="button"
              onClick={onScrollToVote}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-md border border-brass/70 bg-brass-soft px-5 py-2.5 font-bn text-[14px] font-semibold text-brass-ink transition-colors hover:border-emerald hover:bg-emerald-soft hover:text-emerald active:scale-[0.98]"
            >
              <span>ভোট ও প্রস্তাব দিন</span>
              <ArrowRightIcon size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={onEdit}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md border border-line bg-ivory px-4 py-2 font-bn text-[13px] font-semibold text-ink transition-colors hover:border-brass/60 hover:text-emerald active:scale-[0.98]"
          >
            <EditIcon size={15} />
            <span>তথ্য পরিবর্তন করুন</span>
          </button>
        </div>

        <div className="flex flex-col gap-2.5 border-t border-line pt-3 sm:flex-row sm:flex-wrap sm:items-center">
          <a
            href={whatsappInviteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-md border border-success/40 bg-emerald-soft px-4 py-2 font-bn text-[13px] font-semibold text-success transition-colors hover:bg-success hover:text-paper active:scale-[0.98]"
          >
            <ShareIcon size={15} />
            <span>ব্যাচের বন্ধুদের আমন্ত্রণ জানান (WhatsApp)</span>
          </a>

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md border border-line bg-paper px-4 py-2 font-bn text-[13px] font-medium text-ink transition-colors hover:border-brass/60 hover:text-emerald active:scale-[0.98]"
          >
            {copiedLink ? (
              <CheckIcon size={15} className="text-success" />
            ) : (
              <CopyIcon size={15} />
            )}
            <span>{copiedLink ? 'লিংক কপি হয়েছে' : 'লিংক কপি করুন'}</span>
          </button>
        </div>
      </div>

      {downloadNote ? (
        <p role="status" aria-live="polite" className="font-bn text-[13px] font-medium text-success">
          {downloadNote}
        </p>
      ) : null}
    </div>
  );
}
