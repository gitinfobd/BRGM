import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  BATCH_YEARS,
  DEFAULT_REUNION_SETTINGS,
  generateRegistrationCode,
  isValidEmail,
  normalizeBdPhone,
  normalizeOptionKey,
  sanitizeHttpsUrl,
  toDateSafe,
  type CastVoteVoterMeta,
  type PollCategory,
  type PollOption,
  type PollOptionStatus,
  type PollVote,
  type ProposeOptionInput,
  type PublicDirectoryEntry,
  type RegistrationPayload,
  type ReunionSettings,
  type StudentRegistration,
} from '@/types/reunion';

export interface FirebaseErrorInfo {
  code: string;
  message: string;
  isPermissionOrSetup: boolean;
}

const REGISTRATIONS_COL = 'registrations';
const DIRECTORY_COL = 'directory';
const POLL_OPTIONS_COL = 'poll_options';
const POLL_VOTES_COL = 'poll_votes';
const CONFIG_COL = 'reunion_config';
const SETTINGS_DOC = 'settings';
const DEFAULT_ALUMNA_LABEL = 'প্রাক্তন ছাত্রী';
const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

function stripToRawBdDigits(raw: string): string {
  let ascii = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    const idx = BN_DIGITS.indexOf(ch);
    ascii += idx >= 0 ? String(idx) : ch;
  }
  let digits = ascii.replace(/\D/g, '');
  if (digits.startsWith('8801') && digits.length >= 13) {
    digits = digits.slice(2);
  }
  return digits;
}

function normalizeLegacyAlumna(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0 || trimmed === 'Alumna') {
    return DEFAULT_ALUMNA_LABEL;
  }
  return trimmed;
}

export function formatFirebaseError(err: unknown): FirebaseErrorInfo {
  if (typeof err === 'object' && err !== null) {
    const rawCode = 'code' in err && typeof err.code === 'string' ? err.code : '';
    const rawMessage = 'message' in err && typeof err.message === 'string' ? err.message : '';
    const code = rawCode || 'unknown';

    if (code === 'permission-denied' || code === 'PERMISSION_DENIED') {
      return {
        code,
        message:
          'নিরাপত্তা নিয়ম অনুযায়ী এই কাজের অনুমতি পাওয়া যায়নি। অনুগ্রহ করে Google দিয়ে সাইন-ইন করে আবার চেষ্টা করুন।',
        isPermissionOrSetup: true,
      };
    }
    if (code === 'unauthenticated') {
      return {
        code,
        message: 'এই কাজটি করতে অনুগ্রহ করে আগে Google দিয়ে সাইন-ইন করুন।',
        isPermissionOrSetup: true,
      };
    }
    if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
      return {
        code,
        message: 'Google দিয়ে সাইন-ইন পদ্ধতিটি এখনো চালু করা হয়নি। অনুগ্রহ করে আয়োজকদের জানান।',
        isPermissionOrSetup: true,
      };
    }
    if (code === 'auth/unauthorized-domain') {
      return {
        code,
        message: 'এই ওয়েবসাইটের ঠিকানাটি এখনো অনুমোদিত তালিকায় যুক্ত করা হয়নি।',
        isPermissionOrSetup: true,
      };
    }
    if (code === 'auth/popup-blocked') {
      return {
        code,
        message: 'ব্রাউজার পপ-আপ আটকে দিয়েছে। অনুগ্রহ করে পপ-আপ অনুমতি দিয়ে আবার চেষ্টা করুন।',
        isPermissionOrSetup: false,
      };
    }
    if (code === 'auth/popup-closed-by-user') {
      return {
        code,
        message: 'যাচাইকরণ শেষ হওয়ার আগেই সাইন-ইন উইন্ডো বন্ধ করা হয়েছে।',
        isPermissionOrSetup: false,
      };
    }
    if (code === 'failed-precondition') {
      return {
        code,
        message: 'তথ্যভান্ডারের প্রাথমিক সেটআপ এখনো সম্পূর্ণ হয়নি। অনুগ্রহ করে কিছুক্ষণ পর চেষ্টা করুন।',
        isPermissionOrSetup: true,
      };
    }
    if (code === 'unavailable' || code === 'auth/network-request-failed') {
      return {
        code,
        message: 'সার্ভারে সংযোগ পাওয়া যাচ্ছে না। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
        isPermissionOrSetup: false,
      };
    }
    if (rawMessage.length > 0) {
      return { code, message: rawMessage, isPermissionOrSetup: false };
    }
  }

  if (err instanceof Error && err.message.length > 0) {
    return { code: 'error', message: err.message, isPermissionOrSetup: false };
  }

  return {
    code: 'unknown',
    message: 'একটি অপ্রত্যাশিত সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
    isPermissionOrSetup: false,
  };
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asBatch(value: unknown): number {
  const num = asNumber(value, 2007);
  return BATCH_YEARS.includes(num) ? num : 2007;
}

function asPollCategory(value: unknown): PollCategory {
  if (value === 'date' || value === 'fee' || value === 'spot') {
    return value;
  }
  return 'spot';
}

function asPollStatus(value: unknown): PollOptionStatus {
  return value === 'hidden' ? 'hidden' : 'active';
}

function toDirectoryEntry(id: string, data: DocumentData): PublicDirectoryEntry {
  return {
    uid: asString(data.uid, id),
    displayName: normalizeLegacyAlumna(asString(data.displayName, DEFAULT_ALUMNA_LABEL)),
    nickName: asString(data.nickName),
    batch: asBatch(data.batch),
    presentArea: asString(data.presentArea),
    photoURL: sanitizeHttpsUrl(asString(data.photoURL)),
    culturalInterest: asString(data.culturalInterest),
    occupation: asString(data.occupation),
    memoryNote: asString(data.memoryNote),
    registrationCode: asString(data.registrationCode),
    createdAt: data.createdAt ?? null,
  };
}

function toRegistration(id: string, data: DocumentData): StudentRegistration {
  return {
    uid: asString(data.uid, id),
    fullName: asString(data.fullName),
    nickName: asString(data.nickName),
    batch: asBatch(data.batch),
    email: asString(data.email),
    phone: asString(data.phone),
    presentAddress: asString(data.presentAddress),
    occupation: asString(data.occupation),
    memoryNote: asString(data.memoryNote),
    photoURL: sanitizeHttpsUrl(asString(data.photoURL)),
    tshirtSize: asString(data.tshirtSize),
    culturalInterest: asString(data.culturalInterest),
    showNamePublicly: Boolean(data.showNamePublicly),
    registrationCode: asString(data.registrationCode),
    createdAt: data.createdAt ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

function toPollOption(id: string, data: DocumentData): PollOption {
  const feeRaw = data.feeAmount;
  const feeAmount = typeof feeRaw === 'number' && Number.isFinite(feeRaw) ? feeRaw : null;
  return {
    id,
    category: asPollCategory(data.category),
    title: asString(data.title),
    subtitle: asString(data.subtitle),
    eventDate: asString(data.eventDate),
    feeAmount,
    location: asString(data.location),
    normalizedKey: asString(data.normalizedKey),
    createdByUid: asString(data.createdByUid),
    createdByName: normalizeLegacyAlumna(asString(data.createdByName, DEFAULT_ALUMNA_LABEL)),
    createdByBatch: asBatch(data.createdByBatch),
    voteCount: Math.max(0, Math.floor(asNumber(data.voteCount, 0))),
    status: asPollStatus(data.status),
    createdAt: data.createdAt ?? null,
  };
}

function toPollVote(data: DocumentData): PollVote {
  return {
    uid: asString(data.uid),
    category: asPollCategory(data.category),
    optionId: asString(data.optionId),
    voterName: asString(data.voterName),
    voterNickName: asString(data.voterNickName),
    voterBatch: asBatch(data.voterBatch),
    voterPhotoURL: sanitizeHttpsUrl(asString(data.voterPhotoURL)),
    updatedAt: data.updatedAt ?? null,
  };
}

function toReunionSettings(data: DocumentData | undefined): ReunionSettings {
  if (!data) {
    return { ...DEFAULT_REUNION_SETTINGS };
  }
  const isoRaw = asString(data.officialEventDateIso).trim();
  const officialEventDateIso = /^\d{4}-\d{2}-\d{2}$/.test(isoRaw) ? isoRaw : '';
  return {
    votingOpen: typeof data.votingOpen === 'boolean' ? data.votingOpen : true,
    officialDate: asString(data.officialDate),
    officialEventDateIso,
    officialFee: asString(data.officialFee),
    officialSpot: asString(data.officialSpot),
    announcement: asString(data.announcement),
    updatedAt: data.updatedAt ?? null,
    updatedBy: asString(data.updatedBy),
  };
}

export function subscribeDirectory(
  onData: (entries: PublicDirectoryEntry[]) => void,
  onError?: (err: FirebaseErrorInfo) => void,
): Unsubscribe {
  const q = query(collection(db, DIRECTORY_COL), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((snap) => toDirectoryEntry(snap.id, snap.data())));
    },
    (err) => {
      onError?.(formatFirebaseError(err));
    },
  );
}

export function subscribePollOptions(
  onData: (options: PollOption[]) => void,
  onError?: (err: FirebaseErrorInfo) => void,
  includeHidden = false,
): Unsubscribe {
  const colRef = collection(db, POLL_OPTIONS_COL);
  const q = includeHidden ? query(colRef) : query(colRef, where('status', '==', 'active'));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((snap) => toPollOption(snap.id, snap.data()));
      items.sort((a, b) => {
        if (b.voteCount !== a.voteCount) {
          return b.voteCount - a.voteCount;
        }
        const aTime = toDateSafe(a.createdAt)?.getTime() ?? 0;
        const bTime = toDateSafe(b.createdAt)?.getTime() ?? 0;
        return aTime - bTime;
      });
      onData(items);
    },
    (err) => {
      onError?.(formatFirebaseError(err));
    },
  );
}

export function subscribeAllVotes(
  onData: (votes: PollVote[]) => void,
  onError?: (err: FirebaseErrorInfo) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, POLL_VOTES_COL),
    (snapshot) => {
      onData(snapshot.docs.map((snap) => toPollVote(snap.data())));
    },
    (err) => {
      onError?.(formatFirebaseError(err));
    },
  );
}

export function subscribeMyRegistration(
  uid: string,
  onData: (registration: StudentRegistration | null) => void,
  onError?: (err: FirebaseErrorInfo) => void,
): Unsubscribe {
  const docRef = doc(db, REGISTRATIONS_COL, uid);
  return onSnapshot(
    docRef,
    (snap) => {
      onData(snap.exists() ? toRegistration(snap.id, snap.data()) : null);
    },
    (err) => {
      onError?.(formatFirebaseError(err));
    },
  );
}

export function subscribeMyVotes(
  uid: string,
  onData: (votes: PollVote[]) => void,
  onError?: (err: FirebaseErrorInfo) => void,
): Unsubscribe {
  const q = query(collection(db, POLL_VOTES_COL), where('uid', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((snap) => toPollVote(snap.data())));
    },
    (err) => {
      onError?.(formatFirebaseError(err));
    },
  );
}

export function subscribeReunionSettings(
  onData: (settings: ReunionSettings) => void,
  onError?: (err: FirebaseErrorInfo) => void,
): Unsubscribe {
  const docRef = doc(db, CONFIG_COL, SETTINGS_DOC);
  return onSnapshot(
    docRef,
    (snap) => {
      onData(snap.exists() ? toReunionSettings(snap.data()) : { ...DEFAULT_REUNION_SETTINGS });
    },
    (err) => {
      onError?.(formatFirebaseError(err));
    },
  );
}

export function subscribeAllRegistrationsAdmin(
  onData: (rows: StudentRegistration[]) => void,
  onError?: (err: FirebaseErrorInfo) => void,
): Unsubscribe {
  const q = query(collection(db, REGISTRATIONS_COL), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((snap) => toRegistration(snap.id, snap.data())));
    },
    (err) => {
      onError?.(formatFirebaseError(err));
    },
  );
}

export async function registerStudent(
  uid: string,
  payload: RegistrationPayload,
  existing?: StudentRegistration | null,
): Promise<StudentRegistration> {
  if (!uid) {
    throw new Error('নিবন্ধন সম্পন্ন করতে অনুগ্রহ করে আগে Google দিয়ে সাইন-ইন করুন।');
  }

  const fullName = payload.fullName.trim().slice(0, 120);
  const nickName = (payload.nickName ?? '').trim().slice(0, 50);
  const email = payload.email.trim().toLowerCase().slice(0, 254);
  const rawBdDigits = stripToRawBdDigits(payload.phone);
  const phone = normalizeBdPhone(payload.phone);
  const presentAddress = payload.presentAddress.trim().slice(0, 300);
  const occupation = payload.occupation.trim().slice(0, 120);
  const memoryNote = payload.memoryNote.trim().slice(0, 500);
  const photoURL = sanitizeHttpsUrl(payload.photoURL);
  const tshirtSize = (payload.tshirtSize ?? '').trim().slice(0, 30);
  const culturalInterest = (payload.culturalInterest ?? '').trim().slice(0, 80);
  const showNamePublicly = Boolean(payload.showNamePublicly);

  if (fullName.length < 2) {
    throw new Error('অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন (কমপক্ষে ২ অক্ষর)।');
  }
  if (!BATCH_YEARS.includes(payload.batch)) {
    throw new Error('অনুগ্রহ করে ২০০৭ থেকে ২০২৭-এর মধ্যে একটি সঠিক দাখিল ব্যাচ নির্বাচন করুন।');
  }
  if (!isValidEmail(email)) {
    throw new Error('অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা লিখুন।');
  }
  if (!rawBdDigits.startsWith('01')) {
    throw new Error('মোবাইল নম্বর অবশ্যই 01 দিয়ে শুরু হতে হবে।');
  }
  if (rawBdDigits.length !== 11 || !/^01[0-9]{9}$/.test(phone)) {
    throw new Error('মোবাইল নম্বর ঠিক ১১ সংখ্যার হতে হবে।');
  }
  if (presentAddress.length < 4) {
    throw new Error('অনুগ্রহ করে আপনার বর্তমান ঠিকানা লিখুন (কমপক্ষে ৪ অক্ষর)।');
  }

  const isUpdate = Boolean(existing && existing.uid === uid && existing.registrationCode);
  const registrationCode = isUpdate && existing
    ? existing.registrationCode
    : generateRegistrationCode(payload.batch);

  const displayName = showNamePublicly ? fullName : DEFAULT_ALUMNA_LABEL;
  const publicNickName = showNamePublicly ? nickName : '';
  const publicPhotoURL = showNamePublicly ? photoURL : '';
  const nowServer = serverTimestamp();

  const regRef = doc(db, REGISTRATIONS_COL, uid);
  const dirRef = doc(db, DIRECTORY_COL, uid);
  const batch = writeBatch(db);

  if (isUpdate && existing) {
    batch.update(regRef, {
      fullName,
      nickName,
      batch: payload.batch,
      email,
      phone,
      presentAddress,
      occupation,
      memoryNote,
      photoURL,
      tshirtSize,
      culturalInterest,
      showNamePublicly,
      updatedAt: nowServer,
    });
    // STRICTLY non-PII: never store email, phone, or tshirtSize in public directory.
    batch.update(dirRef, {
      displayName,
      nickName: publicNickName,
      batch: payload.batch,
      presentArea: presentAddress,
      photoURL: publicPhotoURL,
      culturalInterest,
      occupation,
      memoryNote,
    });
  } else {
    batch.set(regRef, {
      uid,
      fullName,
      nickName,
      batch: payload.batch,
      email,
      phone,
      presentAddress,
      occupation,
      memoryNote,
      photoURL,
      tshirtSize,
      culturalInterest,
      showNamePublicly,
      registrationCode,
      createdAt: nowServer,
      updatedAt: nowServer,
    });
    // STRICTLY non-PII: never store email, phone, or tshirtSize in public directory.
    batch.set(dirRef, {
      uid,
      displayName,
      nickName: publicNickName,
      batch: payload.batch,
      presentArea: presentAddress,
      photoURL: publicPhotoURL,
      culturalInterest,
      occupation,
      memoryNote,
      registrationCode,
      createdAt: nowServer,
    });
  }

  await batch.commit();

  return {
    uid,
    fullName,
    nickName,
    batch: payload.batch,
    email,
    phone,
    presentAddress,
    occupation,
    memoryNote,
    photoURL,
    tshirtSize,
    culturalInterest,
    showNamePublicly,
    registrationCode,
    createdAt: isUpdate && existing ? existing.createdAt : new Date(),
    updatedAt: new Date(),
  };
}

export async function castVote(
  uid: string,
  category: PollCategory,
  optionId: string,
  voterMeta?: CastVoteVoterMeta,
): Promise<'added' | 'switched' | 'removed'> {
  if (!uid) {
    throw new Error('ভোট দেওয়ার জন্য অনুগ্রহ করে আগে Google দিয়ে সাইন-ইন করুন।');
  }
  if (!optionId) {
    throw new Error('অনুগ্রহ করে একটি সঠিক অপশন নির্বাচন করুন।');
  }

  const voteDocPayload = {
    uid,
    category,
    optionId,
    voterName: normalizeLegacyAlumna(voterMeta?.voterName ?? '').slice(0, 80),
    voterNickName: (voterMeta?.voterNickName ?? '').trim().slice(0, 50),
    voterBatch: asBatch(voterMeta?.voterBatch),
    voterPhotoURL: sanitizeHttpsUrl(voterMeta?.voterPhotoURL),
    updatedAt: serverTimestamp(),
  };

  const voteRef = doc(db, POLL_VOTES_COL, `${uid}_${category}`);
  const targetOptionRef = doc(db, POLL_OPTIONS_COL, optionId);

  return runTransaction(db, async (tx) => {
    // Firestore transactions require all reads before any writes.
    const voteSnap = await tx.get(voteRef);
    const prevOptionId = voteSnap.exists() ? asString(voteSnap.data().optionId) : '';
    const targetSnap = await tx.get(targetOptionRef);

    const prevOptionRef =
      prevOptionId && prevOptionId !== optionId
        ? doc(db, POLL_OPTIONS_COL, prevOptionId)
        : null;
    const prevSnap = prevOptionRef ? await tx.get(prevOptionRef) : null;

    if (!targetSnap.exists()) {
      throw new Error('এই প্রস্তাবটি খুঁজে পাওয়া যায়নি। এটি পরিবর্তন হয়ে থাকতে পারে।');
    }

    const targetData = targetSnap.data();
    const targetStatus = asPollStatus(targetData.status);
    const targetCategory = asPollCategory(targetData.category);
    const currentTargetCount = Math.max(0, Math.floor(asNumber(targetData.voteCount, 0)));

    if (targetCategory !== category) {
      throw new Error('নির্বাচিত অপশনটি এই ভোট বিভাগের অন্তর্ভুক্ত নয়।');
    }

    // (c) Toggle off same option
    if (prevOptionId === optionId) {
      tx.delete(voteRef);
      if (currentTargetCount > 0) {
        tx.update(targetOptionRef, { voteCount: currentTargetCount - 1 });
      }
      return 'removed';
    }

    if (targetStatus !== 'active') {
      throw new Error('এই প্রস্তাবটি বর্তমানে ভোটের জন্য লুকানো আছে।');
    }

    // (b) Switch vote from another option in the same category
    if (prevOptionId) {
      tx.set(voteRef, voteDocPayload);
      if (prevOptionRef && prevSnap && prevSnap.exists()) {
        const prevCount = Math.max(0, Math.floor(asNumber(prevSnap.data().voteCount, 0)));
        if (prevCount > 0) {
          tx.update(prevOptionRef, { voteCount: prevCount - 1 });
        }
      }
      tx.update(targetOptionRef, { voteCount: currentTargetCount + 1 });
      return 'switched';
    }

    // (a) First vote in this category
    tx.set(voteRef, voteDocPayload);
    tx.update(targetOptionRef, { voteCount: currentTargetCount + 1 });
    return 'added';
  });
}

export async function proposePollOption(
  uid: string,
  authorName: string,
  authorBatch: number,
  input: ProposeOptionInput,
  existingVoteOptionId?: string | null,
  autoVote: boolean = !existingVoteOptionId,
  voterMeta?: CastVoteVoterMeta,
): Promise<PollOption> {
  if (!uid) {
    throw new Error('নতুন প্রস্তাব যোগ করার জন্য অনুগ্রহ করে আগে Google দিয়ে সাইন-ইন করুন।');
  }

  const title = input.title.trim().slice(0, 100);
  const subtitle = (input.subtitle ?? '').trim().slice(0, 180);
  const eventDate = (input.eventDate ?? '').trim().slice(0, 20);
  const location = (input.location ?? '').trim().slice(0, 140);
  const feeAmount =
    input.category === 'fee' && typeof input.feeAmount === 'number' && Number.isFinite(input.feeAmount)
      ? Math.max(0, Math.round(input.feeAmount))
      : null;

  if (title.length < 2) {
    throw new Error('অনুগ্রহ করে আপনার প্রস্তাবের একটি স্পষ্ট শিরোনাম লিখুন।');
  }
  if (input.category === 'date' && eventDate.length > 0 && !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    throw new Error('অনুগ্রহ করে ক্যালেন্ডার থেকে একটি সঠিক তারিখ নির্বাচন করুন।');
  }

  const normalizedKey = normalizeOptionKey(input.category, { title, eventDate, feeAmount });

  // Single-field query avoids requiring a composite index.
  const existingSnap = await getDocs(
    query(collection(db, POLL_OPTIONS_COL), where('category', '==', input.category)),
  );
  const duplicate = existingSnap.docs.find((snap) => {
    const data = snap.data();
    return asPollStatus(data.status) === 'active' && asString(data.normalizedKey) === normalizedKey;
  });

  if (duplicate) {
    const existingTitle = asString(duplicate.data().title, title);
    throw new Error(
      `একই ধরনের প্রস্তাব ("${existingTitle}") ইতিমধ্যেই তালিকায় রয়েছে। আপনি সরাসরি সেখানে ভোট দিতে পারেন।`,
    );
  }

  const safeBatch = BATCH_YEARS.includes(authorBatch) ? authorBatch : 2007;
  const safeAuthorName = normalizeLegacyAlumna(authorName).slice(0, 80);
  const newDocRef = doc(collection(db, POLL_OPTIONS_COL));

  await setDoc(newDocRef, {
    category: input.category,
    title,
    subtitle,
    eventDate,
    feeAmount,
    location,
    normalizedKey,
    createdByUid: uid,
    createdByName: safeAuthorName,
    createdByBatch: safeBatch,
    voteCount: 0,
    status: 'active' as PollOptionStatus,
    createdAt: serverTimestamp(),
  });

  let finalVoteCount = 0;
  if (autoVote) {
    await castVote(
      uid,
      input.category,
      newDocRef.id,
      voterMeta ?? {
        voterName: safeAuthorName,
        voterNickName: '',
        voterBatch: safeBatch,
        voterPhotoURL: '',
      },
    );
    finalVoteCount = 1;
  }

  return {
    id: newDocRef.id,
    category: input.category,
    title,
    subtitle,
    eventDate,
    feeAmount,
    location,
    normalizedKey,
    createdByUid: uid,
    createdByName: safeAuthorName,
    createdByBatch: safeBatch,
    voteCount: finalVoteCount,
    status: 'active',
    createdAt: new Date(),
  };
}

export async function updateReunionSettings(
  settings: Partial<Omit<ReunionSettings, 'updatedAt' | 'updatedBy'>>,
  adminEmail: string,
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
    updatedBy: adminEmail.trim(),
  };

  if (typeof settings.votingOpen === 'boolean') {
    payload.votingOpen = settings.votingOpen;
  }
  if (typeof settings.officialDate === 'string') {
    payload.officialDate = settings.officialDate.trim().slice(0, 120);
  }
  if (typeof settings.officialEventDateIso === 'string') {
    const trimmedIso = settings.officialEventDateIso.trim();
    if (trimmedIso.length > 0 && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedIso)) {
      throw new Error('অনুগ্রহ করে YYYY-MM-DD ফরম্যাটে সঠিক অনুষ্ঠানের তারিখ দিন।');
    }
    payload.officialEventDateIso = trimmedIso;
  }
  if (typeof settings.officialFee === 'string') {
    payload.officialFee = settings.officialFee.trim().slice(0, 120);
  }
  if (typeof settings.officialSpot === 'string') {
    payload.officialSpot = settings.officialSpot.trim().slice(0, 160);
  }
  if (typeof settings.announcement === 'string') {
    payload.announcement = settings.announcement.trim().slice(0, 600);
  }

  await setDoc(doc(db, CONFIG_COL, SETTINGS_DOC), payload, { merge: true });
}

export async function toggleOptionStatus(
  optionId: string,
  nextStatus: PollOptionStatus,
): Promise<void> {
  if (!optionId) {
    throw new Error('প্রস্তাবের আইডি পাওয়া যায়নি।');
  }
  await updateDoc(doc(db, POLL_OPTIONS_COL, optionId), {
    status: nextStatus === 'hidden' ? 'hidden' : 'active',
  });
}

interface StarterOptionSeed {
  category: PollCategory;
  title: string;
  subtitle: string;
  eventDate: string;
  feeAmount: number | null;
  location: string;
}

const STARTER_OPTIONS: readonly StarterOptionSeed[] = [
  {
    category: 'date',
    title: 'শুক্রবার, ১৫ জানুয়ারি ২০২৭',
    subtitle: 'ভরা শীতের সকাল — ক্যাম্পাসের আড্ডা ও দলীয় ছবির জন্য দারুণ সময়',
    eventDate: '2027-01-15',
    feeAmount: null,
    location: '',
  },
  {
    category: 'date',
    title: 'শুক্রবার, ২৯ জানুয়ারি ২০২৭',
    subtitle: 'জানুয়ারির শেষ শুক্রবার — দূর থেকে আসা প্রাক্তন ছাত্রীদের জন্য সুবিধাজনক',
    eventDate: '2027-01-29',
    feeAmount: null,
    location: '',
  },
  {
    category: 'date',
    title: 'শুক্রবার, ১২ ফেব্রুয়ারি ২০২৭',
    subtitle: 'ফাল্গুনের আগমনী আবহ — মনোরম আবহাওয়ায় উৎসবমুখর পুনর্মিলনী',
    eventDate: '2027-02-12',
    feeAmount: null,
    location: '',
  },
  {
    category: 'fee',
    title: 'ফ্রি / স্পন্সরড',
    subtitle: 'স্বেচ্ছা অনুদানের মাধ্যমে আয়োজন, যেন সকল বোন সহজেই অংশ নিতে পারেন',
    eventDate: '',
    feeAmount: 0,
    location: '',
  },
  {
    category: 'fee',
    title: 'প্রাথমিক অংশগ্রহণ ফি',
    subtitle: 'সকালের নাস্তা, দুপুরের খাবার ও আসন ব্যবস্থার খরচ অন্তর্ভুক্ত',
    eventDate: '',
    feeAmount: 500,
    location: '',
  },
  {
    category: 'fee',
    title: 'দিনব্যাপী আয়োজন ও স্মারক',
    subtitle: 'খাবার, মুদ্রিত স্মরণিকা, গ্রুপ ছবি ও বিকেলের আপ্যায়নসহ পূর্ণাঙ্গ প্যাকেজ',
    eventDate: '',
    feeAmount: 1000,
    location: '',
  },
  {
    category: 'fee',
    title: 'গ্র্যান্ড উৎসব ও উপহার বক্স',
    subtitle: 'সম্পূর্ণ আতিথেয়তা, স্মারক উপহার, সাংস্কৃতিক পর্ব ও রাতের আপ্যায়ন',
    eventDate: '',
    feeAmount: 1500,
    location: '',
  },
  {
    category: 'spot',
    title: 'বেগম রোকেয়া গার্লস মাদ্রাসা প্রাঙ্গণ',
    subtitle: 'আমাদের চেনা শ্রেণিকক্ষ, প্রাঙ্গণ ও স্মৃতিমাখা আঙিনায় ফিরে যাওয়া',
    eventDate: '',
    feeAmount: null,
    location: 'মাদ্রাসা ক্যাম্পাস প্রাঙ্গণ',
  },
  {
    category: 'spot',
    title: 'জাতীয় উদ্ভিদ উদ্যান ও মিরপুর লন',
    subtitle: 'সবুজ ছায়াঘেরা পরিবেশে পিকনিক ও সহজে যাতায়াতের সুবিধা',
    eventDate: '',
    feeAmount: null,
    location: 'মিরপুর, ঢাকা',
  },
  {
    category: 'spot',
    title: 'পদ্মা রিভারফ্রন্ট হেরিটেজ রিসোর্ট',
    subtitle: 'নদীর পাড়ের খোলা প্রান্তর ও পারিবারিক পরিবেশে দিনব্যাপী ভ্রমণ',
    eventDate: '',
    feeAmount: null,
    location: 'মুন্সিগঞ্জ / মাওয়া',
  },
  {
    category: 'spot',
    title: 'গাজীপুর হেরিটেজ গার্ডেন রিট্রিট',
    subtitle: 'নিরাপদ ও নিরিবিলি ঘেরা বাগানবাড়ি — পর্দা, আরাম ও ছবির জন্য উপযুক্ত',
    eventDate: '',
    feeAmount: null,
    location: 'গাজীপুর জেলা',
  },
];

export async function seedStarterOptions(
  adminUid: string,
  adminName: string,
): Promise<{ added: number; skipped: number }> {
  const existingSnap = await getDocs(collection(db, POLL_OPTIONS_COL));
  const existingKeys = new Set<string>();
  existingSnap.docs.forEach((snap) => {
    const key = asString(snap.data().normalizedKey);
    if (key) {
      existingKeys.add(key);
    }
  });

  const batch = writeBatch(db);
  const safeAuthor = adminName.trim().slice(0, 80) || 'পুনর্মিলনী কমিটি';
  let added = 0;
  let skipped = 0;

  for (const seed of STARTER_OPTIONS) {
    const key = normalizeOptionKey(seed.category, {
      title: seed.title,
      eventDate: seed.eventDate,
      feeAmount: seed.feeAmount,
    });
    if (existingKeys.has(key)) {
      skipped += 1;
      continue;
    }

    const docRef = doc(collection(db, POLL_OPTIONS_COL));
    batch.set(docRef, {
      category: seed.category,
      title: seed.title,
      subtitle: seed.subtitle,
      eventDate: seed.eventDate,
      feeAmount: seed.feeAmount,
      location: seed.location,
      normalizedKey: key,
      createdByUid: adminUid,
      createdByName: safeAuthor,
      createdByBatch: 2007,
      voteCount: 0,
      status: 'active' as PollOptionStatus,
      createdAt: serverTimestamp(),
    });
    existingKeys.add(key);
    added += 1;
  }

  if (added > 0) {
    await batch.commit();
  }

  return { added, skipped };
}

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const firstChar = raw[0] ?? '';
  const needsPrefix =
    firstChar === '=' ||
    firstChar === '+' ||
    firstChar === '-' ||
    firstChar === '@' ||
    firstChar === '\t' ||
    firstChar === '\r';
  const safe = needsPrefix ? `'${raw}` : raw;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function exportRegistrationsCsv(rows: StudentRegistration[]): void {
  if (typeof window === 'undefined') {
    return;
  }

  const headers = [
    'নিবন্ধন কোড / Registration Code',
    'পূর্ণ নাম / Full Name',
    'ডাকনাম / Nickname',
    'ব্যাচ / Batch',
    'ইমেইল / Email',
    'মোবাইল / Phone',
    'বর্তমান ঠিকানা / Present Address',
    'পেশা / Occupation',
    'উপহার সাইজ / Size',
    'সাংস্কৃতিক আগ্রহ / Cultural',
    'স্মৃতি বা সালাম / Memory Note',
    'পাবলিক প্রদর্শন / Visibility',
    'নিবন্ধনের তারিখ / Registered At',
  ];

  const lines: string[] = [headers.map(escapeCsvCell).join(',')];

  for (const row of rows) {
    const regDate = toDateSafe(row.createdAt);
    const formattedDate = regDate ? regDate.toISOString().slice(0, 10) : '';
    lines.push(
      [
        row.registrationCode,
        row.fullName,
        row.nickName,
        row.batch,
        row.email,
        row.phone,
        row.presentAddress,
        row.occupation,
        row.tshirtSize,
        row.culturalInterest,
        row.memoryNote,
        row.showNamePublicly ? 'নাম প্রকাশিত' : 'গোপন (প্রাক্তন ছাত্রী)',
        formattedDate,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  link.setAttribute('href', url);
  link.setAttribute('download', `brgm-reunion-registrations-${today}.csv`);
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
