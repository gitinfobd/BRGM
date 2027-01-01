'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import BatchRollCall from '@/components/BatchRollCall';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import HeroSection from '@/components/HeroSection';
import { AlertIcon, CheckIcon, CloseIcon } from '@/components/Icons';
import RegistrationForm from '@/components/RegistrationForm';
import ReunionPassCard from '@/components/ReunionPassCard';
import VotingStudio from '@/components/VotingStudio';
import { auth, ensureStudentSession, initAnalyticsClient } from '@/lib/firebase';
import {
  formatFirebaseError,
  registerStudent,
  subscribeDirectory,
  subscribeMyRegistration,
  subscribeMyVotes,
  subscribePollOptions,
  subscribeReunionSettings,
} from '@/lib/firestore';
import {
  DEFAULT_REUNION_SETTINGS,
  type PollCategory,
  type PollOption,
  type PollVote,
  type PublicDirectoryEntry,
  type RegistrationPayload,
  type ReunionSettings,
  type StudentRegistration,
} from '@/types/reunion';

export default function HomePage() {
  const [uid, setUid] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [firestoreErrors, setFirestoreErrors] = useState<Record<string, string>>({});

  const [directory, setDirectory] = useState<PublicDirectoryEntry[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(true);

  const [pollOptions, setPollOptions] = useState<PollOption[]>([]);
  const [loadingPolls, setLoadingPolls] = useState(true);

  const [settings, setSettings] = useState<ReunionSettings>(DEFAULT_REUNION_SETTINGS);

  const [myRegistration, setMyRegistration] = useState<StudentRegistration | null>(null);
  const [myVoteDocs, setMyVoteDocs] = useState<PollVote[]>([]);

  const [isEditingRegistration, setIsEditingRegistration] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const anonAttemptedRef = useRef(false);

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

  const handleEnsureSession = useCallback(async (): Promise<string | null> => {
    if (auth.currentUser) {
      setUid(auth.currentUser.uid);
      setAuthNotice(null);
      setFirestoreErrors({});
      return auth.currentUser.uid;
    }
    const result = await ensureStudentSession();
    if (result.user) {
      setUid(result.user.uid);
      setAuthNotice(null);
      setFirestoreErrors({});
      return result.user.uid;
    }
    if (result.errorMessage) {
      setAuthNotice(result.errorMessage);
      setLoadingDirectory(false);
      setLoadingPolls(false);
    }
    return null;
  }, []);

  // Initialize Analytics + Firebase Auth session cleanly on mount
  useEffect(() => {
    void initAnalyticsClient();

    let active = true;
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (!active) {
        return;
      }
      if (user) {
        setUid(user.uid);
        setAuthNotice(null);
        setFirestoreErrors({});
        return;
      }

      setUid(null);
      setMyRegistration(null);
      setMyVoteDocs([]);
      setFirestoreErrors({});
      if (!anonAttemptedRef.current) {
        anonAttemptedRef.current = true;
        void ensureStudentSession().then((result) => {
          if (!active) {
            return;
          }
          if (result.user) {
            setUid(result.user.uid);
            setAuthNotice(null);
            setFirestoreErrors({});
          } else if (result.errorMessage) {
            setAuthNotice(result.errorMessage);
            setLoadingDirectory(false);
            setLoadingPolls(false);
          }
        });
      }
    });

    return () => {
      active = false;
      unsubscribeAuth();
    };
  }, []);

  // Public real-time Firestore subscriptions (gated on authenticated UID to avoid cold-load permission-denied)
  useEffect(() => {
    if (!uid) {
      return;
    }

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
      unsubSettings();
    };
  }, [setListenerError, uid]);

  // Private per-user subscriptions once a session UID exists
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

    const unsubVotes = subscribeMyVotes(
      uid,
      (votes) => {
        setMyVoteDocs(votes);
        setListenerError('votes', null);
      },
      (err) => {
        if (err.isPermissionOrSetup) {
          setListenerError('votes', err.message);
        }
      },
    );

    return () => {
      unsubReg();
      unsubVotes();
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
    for (const vote of myVoteDocs) {
      if (vote.uid === uid && vote.optionId) {
        map[vote.category] = vote.optionId;
      }
    }
    return map;
  }, [myVoteDocs, uid]);

  const firestoreNotice = useMemo(() => {
    const values = Object.values(firestoreErrors);
    return values.length > 0 ? values[0] : null;
  }, [firestoreErrors]);

  const backendNotice = useMemo(() => {
    if (authNotice && firestoreNotice) {
      return `${authNotice} ${firestoreNotice}`;
    }
    return authNotice ?? firestoreNotice;
  }, [authNotice, firestoreNotice]);

  useEffect(() => {
    if (!toastMessage) {
      return;
    }
    const timer = window.setTimeout(() => setToastMessage(null), 9000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleRegistrationSubmit = useCallback(
    async (payload: RegistrationPayload) => {
      const activeUid = uid ?? (await handleEnsureSession());
      if (!activeUid) {
        throw new Error(
          authNotice ??
            'নিরাপদ সেশন চালু করা যায়নি। অনুগ্রহ করে ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন অথবা Google দিয়ে সিঙ্ক করুন।',
        );
      }

      const wasUpdate = Boolean(activeRegistration && activeRegistration.uid === activeUid);
      try {
        const saved = await registerStudent(
          activeUid,
          payload,
          wasUpdate ? activeRegistration : null,
        );
        setMyRegistration(saved);
        setIsEditingRegistration(false);
        setListenerError('reg', null);
        setToastMessage(
          wasUpdate
            ? 'আপনার নিবন্ধন তথ্য সফলভাবে হালনাগাদ করা হয়েছে।'
            : `স্বাগতম, ${saved.fullName}! আপনার ডিজিটাল স্মারক পাস (${saved.registrationCode}) তৈরি হয়েছে — নিচে থেকে ভোট দিন।`,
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
    [activeRegistration, authNotice, handleEnsureSession, scrollToRegister, setListenerError, uid],
  );

  return (
    <div className="flex min-h-dvh flex-col bg-ivory text-ink">
      <Header hasRegistration={Boolean(activeRegistration)} onNavigate={scrollToSection} />

      <main id="main-content" className="flex-1">
        {/* Calm inline backend setup notice (only when Firebase rules/Auth need setup) */}
        {backendNotice ? (
          <div className="border-b border-warning/30 bg-brass-soft/90 px-4 py-3 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-6xl items-start gap-3">
              <AlertIcon size={18} className="mt-0.5 shrink-0 text-warning" />
              <div className="min-w-0 flex-1 font-bn text-[13px] leading-[1.6] text-ink">
                <p className="font-semibold text-brass-ink">সংযোগ বার্তা</p>
                <p className="mt-0.5 text-muted">{backendNotice}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleEnsureSession()}
                className="shrink-0 rounded-md border border-brass/50 bg-paper px-3 py-1.5 font-bn text-[12px] font-semibold text-emerald transition-colors hover:bg-emerald-soft active:scale-[0.97]"
              >
                আবার চেষ্টা করুন
              </button>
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

        {/* Asymmetric Editorial Hero + Live Reunion Ledger */}
        <HeroSection
          directory={directory}
          pollOptions={pollOptions}
          settings={settings}
          hasRegistration={Boolean(activeRegistration)}
          onScrollToRegister={scrollToRegister}
          onScrollToVote={scrollToVote}
        />

        {/* Registration Sheet / Digital Reunion Keepsake Pass */}
        <section
          id="register"
          aria-label="ছাত্রী রেজিস্ট্রেশন ও ডিজিটাল রিইউনিয়ন পাস"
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
                    : 'new'
                }
                existing={activeRegistration}
                sessionReady={Boolean(uid)}
                backendNotice={backendNotice}
                onSubmit={handleRegistrationSubmit}
                onCancelEdit={
                  activeRegistration ? () => setIsEditingRegistration(false) : undefined
                }
                onGoogleSynced={() => {
                  setIsEditingRegistration(false);
                }}
              />
            )}
          </div>
        </section>

        {/* Live Reunion Decision & Voting Studio (owned by ui-voting) */}
        <VotingStudio
          uid={uid}
          studentRegistration={activeRegistration}
          options={pollOptions}
          myVotes={myVotes}
          settings={settings}
          loading={loadingPolls}
          firebaseError={backendNotice}
          onScrollToRegister={scrollToRegister}
          onEnsureSession={handleEnsureSession}
        />

        {/* 21-Batch Roll Call & Non-PII Nostalgia Wall */}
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
