import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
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

export interface AuthActionResult {
  user: User | null;
  redirected?: boolean;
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
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return 'Google দিয়ে সাইন-ইন পদ্ধতিটি এখনো চালু করা হয়নি। অনুগ্রহ করে আয়োজকদের জানান।';
    case 'auth/unauthorized-domain':
      return 'এই ওয়েবসাইটের ঠিকানাটি এখনো অনুমোদিত তালিকায় যুক্ত করা হয়নি। অনুগ্রহ করে আয়োজকদের জানান।';
    case 'auth/network-request-failed':
      return 'ইন্টারনেট সংযোগে সমস্যা হচ্ছে। অনুগ্রহ করে সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।';
    case 'auth/account-exists-with-different-credential':
      return 'এই ইমেইলে অন্য একটি সাইন-ইন পদ্ধতি যুক্ত আছে। অনুগ্রহ করে Google ছাড়া সংশ্লিষ্ট পদ্ধতিতে চেষ্টা করুন।';
    default:
      return 'Google দিয়ে সাইন-ইন সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
  }
}

export async function signInWithGoogle(): Promise<AuthActionResult> {
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    return {
      user: credential.user,
      redirected: false,
      errorCode: null,
      errorMessage: null,
    };
  } catch (err: unknown) {
    const code = getErrorCode(err);

    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      try {
        await signInWithRedirect(auth, googleProvider);
        return {
          user: null,
          redirected: true,
          errorCode: null,
          errorMessage: null,
        };
      } catch (redirectErr: unknown) {
        const redirectCode = getErrorCode(redirectErr);
        return {
          user: null,
          redirected: false,
          errorCode: redirectCode,
          errorMessage: describeAuthError(redirectCode),
        };
      }
    }

    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return {
        user: null,
        redirected: false,
        errorCode: code,
        errorMessage: null,
      };
    }

    return {
      user: null,
      redirected: false,
      errorCode: code,
      errorMessage: describeAuthError(code),
    };
  }
}

export async function completeRedirectSignIn(): Promise<AuthActionResult> {
  try {
    const result = await getRedirectResult(auth);
    if (result && result.user) {
      return {
        user: result.user,
        redirected: false,
        errorCode: null,
        errorMessage: null,
      };
    }
    return {
      user: null,
      redirected: false,
      errorCode: null,
      errorMessage: null,
    };
  } catch (err: unknown) {
    const code = getErrorCode(err);
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return {
        user: null,
        redirected: false,
        errorCode: code,
        errorMessage: null,
      };
    }
    return {
      user: null,
      redirected: false,
      errorCode: code,
      errorMessage: describeAuthError(code),
    };
  }
}

export async function signOutCurrentUser(): Promise<void> {
  await signOut(auth);
}
