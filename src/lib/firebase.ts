import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  signInWithPopup,
  signOut,
  type Auth,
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

function createAuthClient(): Auth {
  if (typeof window === 'undefined') {
    return getAuth(app);
  }
  try {
    return initializeAuth(app, {
      persistence: [
        indexedDBLocalPersistence,
        browserLocalPersistence,
        browserSessionPersistence,
      ],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(app);
  }
}

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth: Auth = createAuthClient();
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let analyticsPromise: Promise<Analytics | null> | null = null;

export interface AuthActionResult {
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

function getErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string') {
    return err.code;
  }
  return 'auth/unknown';
}

function describeAuthError(code: string): string {
  switch (code) {
    case 'auth/popup-blocked':
    case 'auth/operation-not-supported-in-this-environment':
      return `ব্রাউজারে Google পপ-আপ ব্লক করা হয়েছে। অ্যাড্রেস বারের ডানদিকে পপ-আপ Allow করে আবার ক্লিক করুন। (${code})`;
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return `Google দিয়ে সাইন-ইন পদ্ধতিটি এখনো চালু করা হয়নি। অনুগ্রহ করে আয়োজকদের জানান। (${code})`;
    case 'auth/unauthorized-domain':
      return `এই ওয়েবসাইটের ঠিকানাটি এখনো অনুমোদিত তালিকায় যুক্ত করা হয়নি। অনুগ্রহ করে আয়োজকদের জানান। (${code})`;
    case 'auth/network-request-failed':
      return `ইন্টারনেট সংযোগে সমস্যা হচ্ছে। অনুগ্রহ করে সংযোগ পরীক্ষা করে আবার চেষ্টা করুন। (${code})`;
    case 'auth/account-exists-with-different-credential':
      return `এই ইমেইলে অন্য একটি সাইন-ইন পদ্ধতি যুক্ত আছে। (${code})`;
    default:
      return `Google দিয়ে সাইন-ইন সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন। (${code})`;
  }
}

export async function signInWithGoogle(): Promise<AuthActionResult> {
  try {
    // Invoke popup synchronously within the user gesture to avoid Chrome popup blocking.
    const credential = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
    return {
      user: credential.user,
      errorCode: null,
      errorMessage: null,
    };
  } catch (err: unknown) {
    const code = getErrorCode(err);

    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return {
        user: null,
        errorCode: code,
        errorMessage: null,
      };
    }

    return {
      user: null,
      errorCode: code,
      errorMessage: describeAuthError(code),
    };
  }
}

export async function signOutCurrentUser(): Promise<void> {
  await signOut(auth);
}
