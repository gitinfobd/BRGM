import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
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
  redirected?: boolean;
  errorCode: string | null;
  errorMessage: string | null;
}

export function isSameOriginAuthDomain(): boolean {
  return typeof window !== 'undefined' && firebaseConfig.authDomain === window.location.host;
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
      return `ব্রাউজার বা এক্সটেনশন (যেমন uBlock / পপ-আপ ব্লকার) Google পপ-আপ ব্লক করেছে। অ্যাড্রেস বার থেকে পপ-আপ Allow করুন অথবা নিচের ইমেইল ও পাসওয়ার্ড দিয়ে প্রবেশ করুন। (${code})`;
    case 'auth/invalid-email':
      return `সঠিক ইমেইল ঠিকানা লিখুন। (${code})`;
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return `ইমেইল অথবা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে আবার চেষ্টা করুন। (${code})`;
    case 'auth/user-not-found':
      return `এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি। নতুন অ্যাকাউন্ট তৈরি করে প্রবেশ করুন। (${code})`;
    case 'auth/email-already-in-use':
      return `এই ইমেইল দিয়ে ইতিমধ্যেই একটি অ্যাকাউন্ট তৈরি করা আছে। অনুগ্রহ করে লগইন করুন। (${code})`;
    case 'auth/weak-password':
      return `পাসওয়ার্ডটি অন্তত ৬ অক্ষরের হতে হবে। (${code})`;
    case 'auth/too-many-requests':
      return `অতিরিক্ত চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন। (${code})`;
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return `এই সাইন-ইন পদ্ধতিটি এখনো চালু করা হয়নি। অনুগ্রহ করে আয়োজকদের জানান। (${code})`;
    case 'auth/unauthorized-domain':
      return `এই ওয়েবসাইটের ঠিকানাটি এখনো অনুমোদিত তালিকায় যুক্ত করা হয়নি। অনুগ্রহ করে আয়োজকদের জানান। (${code})`;
    case 'auth/network-request-failed':
      return `ইন্টারনেট সংযোগে সমস্যা হচ্ছে। অনুগ্রহ করে সংযোগ পরীক্ষা করে আবার চেষ্টা করুন। (${code})`;
    case 'auth/account-exists-with-different-credential':
      return `এই ইমেইলে অন্য একটি সাইন-ইন পদ্ধতি যুক্ত আছে। (${code})`;
    default:
      return `সাইন-ইন সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন। (${code})`;
  }
}

export async function signInWithGoogle(): Promise<AuthActionResult> {
  const startedAt = Date.now();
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

    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      if (isSameOriginAuthDomain()) {
        try {
          await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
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
            errorCode: redirectCode,
            errorMessage: describeAuthError(redirectCode),
          };
        }
      }
      return {
        user: null,
        errorCode: code,
        errorMessage: describeAuthError(code),
      };
    }

    if (code === 'auth/popup-closed-by-user') {
      if (Date.now() - startedAt < 2500) {
        return {
          user: null,
          errorCode: code,
          errorMessage:
            'Google লগইন পপ-আপটি সাথে সাথেই বন্ধ হয়ে গেছে (ব্রাউজার/uBlock বা থার্ড-পার্টি কুকি ব্লকের কারণে হতে পারে)। পপ-আপ Allow করুন অথবা নিচের ইমেইল ও পাসওয়ার্ড দিয়ে প্রবেশ করুন। (auth/popup-closed-by-user)',
        };
      }
      return {
        user: null,
        errorCode: code,
        errorMessage: null,
      };
    }

    if (code === 'auth/cancelled-popup-request') {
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

export async function completeRedirectSignIn(): Promise<AuthActionResult> {
  if (typeof window === 'undefined') {
    return {
      user: null,
      errorCode: null,
      errorMessage: null,
    };
  }
  try {
    const result = await getRedirectResult(auth, browserPopupRedirectResolver);
    return {
      user: result && result.user ? result.user : null,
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

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<AuthActionResult> {
  const cleanEmail = email.trim();
  try {
    const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
    return {
      user: credential.user,
      errorCode: null,
      errorMessage: null,
    };
  } catch (err: unknown) {
    const code = getErrorCode(err);
    return {
      user: null,
      errorCode: code,
      errorMessage: describeAuthError(code),
    };
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
): Promise<AuthActionResult> {
  const cleanEmail = email.trim();
  try {
    const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    return {
      user: credential.user,
      errorCode: null,
      errorMessage: null,
    };
  } catch (err: unknown) {
    const code = getErrorCode(err);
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
