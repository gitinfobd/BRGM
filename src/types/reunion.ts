export const ADMIN_EMAIL_SHA256 =
  '5e02ac6c5e8b237c3604e5f7636964839467dc608cd2ebbb0f88c4f9709454bf';

export const BATCH_YEARS: readonly number[] = [
  2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017,
  2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027,
];

export const TSHIRT_SIZES = ['S', 'M', 'L', 'XL', 'XXL', 'প্রয়োজন নেই'] as const;

export const CULTURAL_INTERESTS = [
  'হামদ ও নাত',
  'কবিতা আবৃত্তি',
  'স্মৃতিচারণ',
  'কুইজ ও খেলা',
  'দর্শক হিসেবে থাকব',
] as const;

export type PollCategory = 'date' | 'fee' | 'spot';

export const POLL_CATEGORIES: readonly PollCategory[] = ['date', 'fee', 'spot'];

export type PollOptionStatus = 'active' | 'hidden';

export interface TimestampLikeObj {
  toDate: () => Date;
  seconds?: number;
  nanoseconds?: number;
}

export type FirestoreDate = TimestampLikeObj | Date | string | number | null | undefined;

export interface StudentRegistration {
  uid: string;
  fullName: string;
  nickName: string;
  batch: number;
  email: string;
  phone: string;
  presentAddress: string;
  occupation: string;
  memoryNote: string;
  photoURL: string;
  tshirtSize: string;
  culturalInterest: string;
  showNamePublicly: boolean;
  registrationCode: string;
  createdAt: FirestoreDate;
  updatedAt: FirestoreDate;
}

export interface PublicDirectoryEntry {
  uid: string;
  displayName: string;
  nickName: string;
  batch: number;
  presentArea: string;
  photoURL: string;
  culturalInterest: string;
  occupation: string;
  memoryNote: string;
  registrationCode: string;
  createdAt: FirestoreDate;
}

export interface PollOption {
  id: string;
  category: PollCategory;
  title: string;
  subtitle: string;
  eventDate: string;
  feeAmount: number | null;
  location: string;
  normalizedKey: string;
  createdByUid: string;
  createdByName: string;
  createdByBatch: number;
  voteCount: number;
  status: PollOptionStatus;
  createdAt: FirestoreDate;
}

export interface PollVote {
  uid: string;
  category: PollCategory;
  optionId: string;
  voterName: string;
  voterNickName: string;
  voterBatch: number;
  voterPhotoURL: string;
  updatedAt: FirestoreDate;
}

export interface CastVoteVoterMeta {
  voterName: string;
  voterNickName: string;
  voterBatch: number;
  voterPhotoURL: string;
}

export interface ReunionSettings {
  votingOpen: boolean;
  officialDate: string;
  officialEventDateIso: string;
  officialFee: string;
  officialSpot: string;
  announcement: string;
  updatedAt: FirestoreDate;
  updatedBy: string;
}

export const DEFAULT_REUNION_SETTINGS: ReunionSettings = {
  votingOpen: true,
  officialDate: '',
  officialEventDateIso: '',
  officialFee: '',
  officialSpot: '',
  announcement: '',
  updatedAt: null,
  updatedBy: '',
};

export interface RegistrationPayload {
  fullName: string;
  nickName: string;
  batch: number;
  email: string;
  phone: string;
  presentAddress: string;
  occupation: string;
  memoryNote: string;
  photoURL: string;
  tshirtSize: string;
  culturalInterest: string;
  showNamePublicly: boolean;
}

export interface ProposeOptionInput {
  category: PollCategory;
  title: string;
  subtitle?: string;
  eventDate?: string;
  feeAmount?: number | null;
  location?: string;
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function toAsciiDigits(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const bnIndex = BN_DIGITS.indexOf(ch);
    out += bnIndex >= 0 ? String(bnIndex) : ch;
  }
  return out;
}

export function toBengaliDigits(value: string | number): string {
  const str = String(value);
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      out += BN_DIGITS[code - 48];
    } else {
      out += str[i];
    }
  }
  return out;
}

export function sanitizeHttpsUrl(raw: string | null | undefined): string {
  if (typeof raw !== 'string') {
    return '';
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 500) {
    return '';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return '';
    }
    const href = parsed.toString();
    return href.length <= 500 ? href : '';
  } catch {
    return '';
  }
}

export async function isAuthorizedAdminEmail(
  email: string | null | undefined,
): Promise<boolean> {
  if (typeof email !== 'string') {
    return false;
  }
  const normalized = email.trim().toLowerCase();
  if (normalized.length === 0) {
    return false;
  }
  const subtle = globalThis.crypto?.subtle;
  if (!subtle || typeof subtle.digest !== 'function') {
    return false;
  }
  const data = new TextEncoder().encode(normalized);
  const digest = await subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex === ADMIN_EMAIL_SHA256;
}

export function normalizeBdPhone(raw: string): string {
  let digits = toAsciiDigits(raw).replace(/\D/g, '');
  if (digits.startsWith('8801') && digits.length >= 13) {
    digits = digits.slice(2);
  }
  return digits.slice(0, 11);
}

export function isValidPhone(raw: string): boolean {
  return /^01[0-9]{9}$/.test(normalizeBdPhone(raw));
}

export function isValidEmail(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 254) {
    return false;
  }
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmed);
}

export function generateRegistrationCode(batch: number): string {
  const safeBatch = BATCH_YEARS.includes(batch) ? batch : 2007;
  const randomValues = new Uint8Array(4);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(randomValues);
  } else {
    const seed = Date.now();
    for (let i = 0; i < 4; i += 1) {
      randomValues[i] = (seed + i * 37) % 256;
    }
  }
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += CODE_ALPHABET[randomValues[i] % CODE_ALPHABET.length];
  }
  return `BRGM-${safeBatch}-${suffix}`;
}

export function normalizeOptionKey(
  category: PollCategory,
  input: { title?: string; eventDate?: string; feeAmount?: number | null },
): string {
  if (category === 'date') {
    const eventDate = (input.eventDate ?? '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
      return `date:${eventDate}`;
    }
  }

  if (category === 'fee') {
    const fee = input.feeAmount;
    if (typeof fee === 'number' && Number.isFinite(fee) && fee >= 0) {
      return `fee:${Math.round(fee)}`;
    }
    const digitsMatch = toAsciiDigits(input.title ?? '').replace(/,/g, '').match(/\d+/);
    if (digitsMatch && digitsMatch[0].length > 0) {
      return `fee:${Number.parseInt(digitsMatch[0], 10)}`;
    }
  }

  const rawTitle = (input.title ?? '').trim().toLowerCase();
  const slug = rawTitle
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

  return `${category}:${slug || 'option'}`;
}

export function formatBdt(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) {
    return 'ফ্রি / ৳০';
  }
  return `৳${toBengaliDigits(Math.round(amount).toLocaleString('en-US'))}`;
}

export function toDateSafe(value: FirestoreDate): Date | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'object' && typeof value.toDate === 'function') {
    const converted = value.toDate();
    return Number.isNaN(converted.getTime()) ? null : converted;
  }
  if (typeof value === 'object' && typeof value.seconds === 'number') {
    const ms = value.seconds * 1000 + Math.floor((value.nanoseconds ?? 0) / 1_000_000);
    const converted = new Date(ms);
    return Number.isNaN(converted.getTime()) ? null : converted;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const converted = new Date(value);
    return Number.isNaN(converted.getTime()) ? null : converted;
  }
  return null;
}

export function formatTimestamp(value: FirestoreDate, fallback = 'এইমাত্র'): string {
  const date = toDateSafe(value);
  if (!date) {
    return fallback;
  }
  return date.toLocaleDateString('bn-BD', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatEventDate(isoDate: string, fallback = ''): string {
  const trimmed = isoDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return fallback || trimmed;
  }
  const [yearStr, monthStr, dayStr] = trimmed.split('-');
  const date = new Date(
    Date.UTC(Number.parseInt(yearStr, 10), Number.parseInt(monthStr, 10) - 1, Number.parseInt(dayStr, 10)),
  );
  if (Number.isNaN(date.getTime())) {
    return fallback || trimmed;
  }
  return date.toLocaleDateString('bn-BD', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
