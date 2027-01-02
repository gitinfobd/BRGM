'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import BatchRollCall from '@/components/BatchRollCall';
import CountdownBanner from '@/components/CountdownBanner';
import Footer from '@/components/Footer';
import Header, { type PortalAuthUser } from '@/components/Header';
import HeroSection from '@/components/HeroSection';
import { AlertIcon, CheckIcon, CloseIcon } from '@/components/Icons';
import RegistrationForm from '@/components/RegistrationForm';
import ReunionPassCard from '@/components/ReunionPassCard';
import VotingStudio from '@/components/VotingStudio';
import {
  auth,
  completeRedirectSignIn,
  initAnalyticsClient,
  signInWithEmail,
  signInWithGoogle,
  signOutCurrentUser,
  signUpWithEmail,
} from '@/lib/firebase';
import {
  formatFirebaseError,
  registerStudent,
  subscribeAllVotes,
  subscribeDirectory,
  subscribeMyRegistration,
  subscribePollOptions,
  subscribeReunionSettings,
} from '@/lib/firestore';
import {
  DEFAULT_REUNION_SETTINGS,
  isAuthorizedAdminEmail,
  type PollCategory,
  type PollOption,
  type PollVote,
  type PublicDirectoryEntry,
  type RegistrationPayload,
  type ReunionSettings,
  type StudentRegistration,
} from '@/types/reunion';

export default function HomePage() {
  const [authUser, setAuthUser] = useState<PortalAuthUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [firestoreErrors, setFirestoreErrors] = useState<Record<string, string>>({});

  const [directory, setDirectory] = useState<PublicDirectoryEntry[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(true);

  const [pollOptions, setPollOptions] = useState<PollOption[]>([]);
  const [loadingPolls, setLoadingPolls] = useState(true);

  const [allVotes, setAllVotes] = useState<PollVote[]>([]);
  const [settings, setSettings] = useState<ReunionSettings>(DEFAULT_REUNION_SETTINGS);

  const [myRegistration, setMyRegistration] = useState<StudentRegistration | null>(null);
  const [isEditingRegistration, setIsEditingRegistration] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const adminCheckSeqRef = useRef(0);
  const uid = authUser?.uid ?? null;

  const scrollToSection = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const scrollToRegister = useCallback(() => scrollToSection('register'), [scrollToSection]);
  const scrollToVote = useCallback(() => scrollToSection('vote'), [scrollToSection]);

  const setListenerError = useCallback((key: string, message: string | null) => {
    setFirestoreErrors((prev) => {
      if (message === null) {
        if (!(key in prev)) {
          return prev;
        }
        const next = { ...prev };
        delete next[key];
        return next;
      }
      if (prev[key] === message) {
        return prev;
      }
      return { ...prev, [key]: message };
    });
  }, []);

  const applySignedInUser = useCallback((signedIn: User) => {
    adminCheckSeqRef.current += 1;
    const currentSeq = adminCheckSeqRef.current;

    setAuthError(null);
    setAuthUser({
      uid: signedIn.uid,
      displayName: signedIn.displayName,
      email: signedIn.email,
      photoURL: signedIn.photoURL,
    });

    if (signedIn.emailVerified === true && signedIn.email) {
      void isAuthorizedAdminEmail(signedIn.email).then((matched) => {
        if (adminCheckSeqRef.current === currentSeq) {
          setIsAdmin(matched);
        }
      });
    } else {
      setIsAdmin(false);
    }
  }, []);

  const handleSignInGoogle = useCallback(async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const result = await signInWithGoogle();
      if (result.redirected) {
        return;
      }
      if (result.user) {
        applySignedInUser(result.user);
        return;
      }
      if (result.errorMessage) {
        setAuthError(result.errorMessage);
      }
    } finally {
      setAuthLoading(false);
    }
  }, [applySignedInUser]);

  const handleEmailSignIn = useCallback(
    async (email: string, password: string): Promise<string | null> => {
      setAuthError(null);
      setAuthLoading(true);
      try {
        const result = await signInWithEmail(email, password);
        if (result.user) {
          applySignedInUser(result.user);
          return null;
        }
        if (result.errorMessage) {
          setAuthError(result.errorMessage);
          return result.errorMessage;
        }
        return null;
      } finally {
        setAuthLoading(false);
      }
    },
    [applySignedInUser],
  );

  const handleEmailSignUp = useCallback(
    async (email: string, password: string): Promise<string | null> => {
      setAuthError(null);
      setAuthLoading(true);
      try {
        const result = await signUpWithEmail(email, password);
        if (result.user) {
          applySignedInUser(result.user);
          return null;
        }
        if (result.errorMessage) {
          setAuthError(result.errorMessage);
          return result.errorMessage;
        }
        return null;
      } finally {
        setAuthLoading(false);
      }
    },
    [applySignedInUser],
  );

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    setIsEditingRegistration(false);
    try {
      await signOutCurrentUser();
    } catch {
      setAuthError('লগআউট করতে সমস্যা হয়েছে। অনুগ্রহ করে পেজটি রিফ্রেশ করুন।');
    }
  }, []);

  // Initialize Analytics, complete any same-origin redirect sign-in, and listen to Auth state
  useEffect(() => {
    void initAnalyticsClient();

    let active = true;
    void completeRedirectSignIn().then((result) => {
      if (!active) {
        return;
      }
      if (result.user && !result.user.isAnonymous) {
        applySignedInUser(result.user);
      } else if (result.errorMessage) {
        setAuthError(result.errorMessage);
      }
    });

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (!active) {
        return;
      }
      if (!user || user.isAnonymous) {
        adminCheckSeqRef.current += 1;
        setAuthUser(null);
        setIsAdmin(false);
        setMyRegistration(null);
        return;
      }

      applySignedInUser(user);
    });

    return () => {
      active = false;
      unsubscribeAuth();
    };
  }, [applySignedInUser]);

  // Public real-time Firestore subscriptions — NO login gate required on reads
  useEffect(() => {
    const unsubDir = subscribeDirectory(
      (entries) => {
        setDirectory(entries);
        setLoadingDirectory(false);
        setListenerError('dir', null);
      },
      (err) => {
        setLoadingDirectory(false);
        if (err.isPermissionOrSetup) {
          setListenerError('dir', err.message);
        }
      },
    );

    const unsubPolls = subscribePollOptions(
      (options) => {
        setPollOptions(options);
        setLoadingPolls(false);
        setListenerError('polls', null);
      },
      (err) => {
        setLoadingPolls(false);
        if (err.isPermissionOrSetup) {
          setListenerError('polls', err.message);
        }
      },
      false,
    );

    const unsubVotes = subscribeAllVotes(
      (votes) => {
        setAllVotes(votes);
        setListenerError('votes', null);
      },
      (err) => {
        if (err.isPermissionOrSetup) {
          setListenerError('votes', err.message);
        }
      },
    );

    const unsubSettings = subscribeReunionSettings(
      (nextSettings) => {
        setSettings(nextSettings);
        setListenerError('settings', null);
      },
      (err) => {
        if (err.isPermissionOrSetup) {
          setListenerError('settings', err.message);
        }
      },
    );

    return () => {
      unsubDir();
      unsubPolls();
      unsubVotes();
      unsubSettings();
    };
  }, [setListenerError]);

  // Private per-user registration subscription only when signed in
  useEffect(() => {
    if (!uid) {
      return;
    }

    const unsubReg = subscribeMyRegistration(
      uid,
      (registration) => {
        setMyRegistration(registration);
        setListenerError('reg', null);
      },
      (err) => {
        if (err.isPermissionOrSetup) {
          setListenerError('reg', err.message);
        }
      },
    );

    return () => {
      unsubReg();
    };
  }, [setListenerError, uid]);

  const activeRegistration = useMemo(() => {
    if (!uid || !myRegistration || myRegistration.uid !== uid) {
      return null;
    }
    return myRegistration;
  }, [myRegistration, uid]);

  const myVotes = useMemo<Partial<Record<PollCategory, string>>>(() => {
    const map: Partial<Record<PollCategory, string>> = {};
    if (!uid) {
      return map;
    }
    for (const vote of allVotes) {
      if (vote.uid === uid && vote.optionId) {
        map[vote.category] = vote.optionId;
      }
    }
    return map;
  }, [allVotes, uid]);

  const publicErrorNotice = useMemo(() => {
    const values = Object.values(firestoreErrors);
    return values.length > 0 ? values[0] : null;
  }, [firestoreErrors]);

  useEffect(() => {
    if (!toastMessage) {
      return;
    }
    const timer = window.setTimeout(() => setToastMessage(null), 9000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleHeroPrimaryAction = useCallback(() => {
    if (activeRegistration || authUser) {
      scrollToRegister();
      return;
    }
    void handleSignInGoogle();
  }, [activeRegistration, authUser, handleSignInGoogle, scrollToRegister]);

  const handleRegistrationSubmit = useCallback(
    async (payload: RegistrationPayload) => {
      if (!uid) {
        throw new Error('নিবন্ধন সম্পন্ন করতে অনুগ্রহ করে আগে Google দিয়ে লগইন করুন।');
      }

      const wasUpdate = Boolean(activeRegistration && activeRegistration.uid === uid);
      try {
        const saved = await registerStudent(
          uid,
          payload,
          wasUpdate ? activeRegistration : null,
        );
        setMyRegistration(saved);
        setIsEditingRegistration(false);
        setListenerError('reg', null);
        setToastMessage(
          wasUpdate
            ? 'আপনার নিবন্ধন তথ্য সফলভাবে হালনাগাদ করা হয়েছে।'
            : `স্বাগতম, ${saved.fullName}! আপনার ডিজিটাল পাস (${saved.registrationCode}) তৈরি হয়েছে — নিচে থেকে ভোট দিন।`,
        );
        window.setTimeout(() => scrollToRegister(), 80);
      } catch (err: unknown) {
        const info = formatFirebaseError(err);
        if (info.isPermissionOrSetup) {
          setListenerError('reg', info.message);
        }
        throw err;
      }
    },
    [activeRegistration, scrollToRegister, setListenerError, uid],
  );

  return (
    <div className="flex min-h-dvh flex-col bg-ivory text-ink">
      <Header
        hasRegistration={Boolean(activeRegistration)}
        authUser={authUser}
        isAdmin={isAdmin}
        authLoading={authLoading}
        onNavigate={scrollToSection}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
      />

      <main id="main-content" className="flex-1">
        {/* Prominent auth error alert right below header so every login click gives clear feedback */}
        {authError ? (
          <div
            role="alert"
            aria-live="assertive"
            className="border-b border-danger/35 bg-[#FDF2F2] px-4 py-3 sm:px-6 lg:px-8"
          >
            <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-2.5 font-bn text-[13px] leading-[1.6] text-danger">
                <AlertIcon size={18} className="mt-0.5 shrink-0 text-danger" />
                <p className="font-medium">{authError}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={scrollToRegister}
                  className="inline-flex min-h-[36px] items-center rounded-md border border-danger/40 bg-paper px-3 py-1.5 font-bn text-[12px] font-semibold text-danger transition-colors hover:bg-danger hover:text-paper active:scale-[0.97]"
                >
                  ইমেইল দিয়ে লগইন করুন
                </button>
                <button
                  type="button"
                  onClick={() => setAuthError(null)}
                  aria-label="সতর্কবার্তা বন্ধ করুন"
                  className="rounded-md p-1.5 text-danger/80 transition-colors hover:bg-danger/10 hover:text-danger"
                >
                  <CloseIcon size={16} />
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Calm inline backend error notice only if a public/private Firestore read fails */}
        {publicErrorNotice ? (
          <div className="border-b border-warning/30 bg-brass-soft/90 px-4 py-3 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-6xl items-start gap-3">
              <AlertIcon size={18} className="mt-0.5 shrink-0 text-warning" />
              <div className="min-w-0 flex-1 font-bn text-[13px] leading-[1.6] text-ink">
                <p className="font-semibold text-brass-ink">তথ্য লোড বার্তা</p>
                <p className="mt-0.5 text-muted">{publicErrorNotice}</p>
              </div>
            </div>
          </div>
        ) : null}

        {/* Post-registration confirmation banner */}
        {toastMessage ? (
          <div
            role="status"
            aria-live="polite"
            className="border-b border-success/30 bg-emerald-soft px-4 py-3 sm:px-6 lg:px-8"
          >
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 font-bn text-[14px] font-medium text-emerald">
                <CheckIcon size={17} className="mt-0.5 shrink-0 text-success" />
                <span>{toastMessage}</span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={scrollToVote}
                  className="hidden rounded-md bg-emerald px-3 py-1.5 font-bn text-[12px] font-semibold text-paper transition-colors hover:bg-emerald-deep sm:inline-flex"
                >
                  নিচে ভোট দিন
                </button>
                <button
                  type="button"
                  onClick={() => setToastMessage(null)}
                  aria-label="বার্তা বন্ধ করুন"
                  className="rounded-md p-1 text-emerald/80 transition-colors hover:bg-emerald/10 hover:text-emerald"
                >
                  <CloseIcon size={16} />
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* 1. Asymmetric Editorial Hero + Live Reunion Ledger */}
        <HeroSection
          directory={directory}
          pollOptions={pollOptions}
          settings={settings}
          isSignedIn={Boolean(authUser)}
          hasRegistration={Boolean(activeRegistration)}
          authLoading={authLoading}
          onPrimaryAction={handleHeroPrimaryAction}
          onScrollToVote={scrollToVote}
        />

        {/* 2. Live Heritage Emerald & Brass Countdown Banner */}
        <CountdownBanner
          settings={settings}
          pollOptions={pollOptions}
          onScrollToVote={scrollToVote}
        />

        {/* 3. Google Gate / Registration Form / Digital Pass */}
        <section
          id="register"
          aria-label="শিক্ষার্থী রেজিস্ট্রেশন ও ডিজিটাল পাস"
          className="scroll-mt-24 py-14 sm:py-20"
        >
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="heirloom-rule mb-10" aria-hidden="true" />
            {activeRegistration && !isEditingRegistration ? (
              <ReunionPassCard
                registration={activeRegistration}
                onEdit={() => setIsEditingRegistration(true)}
                onScrollToVote={scrollToVote}
              />
            ) : (
              <RegistrationForm
                key={
                  activeRegistration
                    ? `${activeRegistration.uid}-${activeRegistration.registrationCode}`
                    : authUser
                      ? `signed-in-${authUser.uid}`
                      : 'signed-out'
                }
                authUser={authUser}
                authLoading={authLoading}
                authError={authError}
                existing={activeRegistration}
                backendNotice={publicErrorNotice}
                onSignInGoogle={handleSignInGoogle}
                onSignInEmail={handleEmailSignIn}
                onSignUpEmail={handleEmailSignUp}
                onSubmit={handleRegistrationSubmit}
                onCancelEdit={
                  activeRegistration ? () => setIsEditingRegistration(false) : undefined
                }
              />
            )}
          </div>
        </section>

        {/* 4. Transparent Voting Studio (owned by ui-voting) */}
        <VotingStudio
          uid={uid}
          authUser={authUser}
          studentRegistration={activeRegistration}
          options={pollOptions}
          allVotes={allVotes}
          myVotes={myVotes}
          settings={settings}
          loading={loadingPolls}
          firebaseError={publicErrorNotice}
          onScrollToRegister={scrollToRegister}
          onSignInGoogle={handleSignInGoogle}
        />

        {/* 5. Top 5 Leaderboard, 21-Batch Roll Call, Search & Transparent Roster */}
        <BatchRollCall
          directory={directory}
          loading={loadingDirectory}
          onScrollToRegister={scrollToRegister}
        />
      </main>

      <Footer />
    </div>
  );
}
