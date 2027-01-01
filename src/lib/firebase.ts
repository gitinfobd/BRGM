import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import {
  getAuth,
  GoogleAuthProvider,
  signInAnonymously,
  type User,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig: FirebaseOptions = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? 'AIzaSyAwcfV33Svfb6YUHOR9cmzab00LMIKVp4g',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? 'brgm2007.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? 'brgm2007',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? 'brgm2007.firebasestorage.app',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '1067570408587',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? '1:1067570408587:web:9e961cea7c271a8a55388e',
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID ?? 'G-BKF61HJ6FH',
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let analyticsPromise: Promise<Analytics | null> | null = null;
let sessionPromise: Promise<StudentSessionResult> | null = null;

export interface StudentSessionResult {
  user: User | null;
  errorCode: string | null;
  errorMessage: string | null;
}

export async function initAnalyticsClient(): Promise<Analytics | null> {
  if (typeof window === 'undefined') {
    return null;
  }
  if (!analyticsPromise) {
    analyticsPromise = isSupported()
      .then((supported) => (supported ? getAnalytics(app) : null))
      .catch(() => null);
  }
  return analyticsPromise;
}

function describeAuthError(code: string): string {
  switch (code) {
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return 'নিরাপদ প্রবেশের পদ্ধতি এখনো চালু করা হয়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন অথবা আয়োজকদের সাথে যোগাযোগ করুন।';
    case 'auth/unauthorized-domain':
      return 'এই ডোমেইন থেকে প্রবেশের অনুমতি এখনো সেট করা হয়নি। অনুগ্রহ করে আয়োজকদের জানান।';
    case 'auth/network-request-failed':
      return 'ইন্টারনেট সংযোগে সমস্যা হচ্ছে। অনুগ্রহ করে সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।';
    default:
      return 'আপনার নিরাপদ পুনর্মিলনী সেশন চালু করা যায়নি। অনুগ্রহ করে পেজটি রিফ্রেশ করে আবার চেষ্টা করুন।';
  }
}

export async function ensureStudentSession(): Promise<StudentSessionResult> {
  if (auth.currentUser) {
    return { user: auth.currentUser, errorCode: null, errorMessage: null };
  }

  if (sessionPromise) {
    return sessionPromise;
  }

  sessionPromise = (async (): Promise<StudentSessionResult> => {
    try {
      if (typeof auth.authStateReady === 'function') {
        await auth.authStateReady();
      }
      if (auth.currentUser) {
        return { user: auth.currentUser, errorCode: null, errorMessage: null };
      }
      const credential = await signInAnonymously(auth);
      return { user: credential.user, errorCode: null, errorMessage: null };
    } catch (err: unknown) {
      const maybeCode =
        typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string'
          ? err.code
          : 'auth/unknown';
      return {
        user: null,
        errorCode: maybeCode,
        errorMessage: describeAuthError(maybeCode),
      };
    } finally {
      sessionPromise = null;
    }
  })();

  return sessionPromise;
}
