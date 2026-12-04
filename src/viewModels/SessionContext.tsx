import { createContext, use, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';

import { signIn as fbSignIn, signOut as fbSignOut, signUp as fbSignUp, useAuthUser } from '@/models/api/auth';
import { api } from '@/models/api/client';
import {
  logAutoCrumbLocationAfterSignIn,
  resumeAutoCrumbTracking,
  resetAutoCrumbSession,
  stopAutoCrumbTracking,
  updateAutoCrumbConfig,
} from '@/models/auto-crumbs';

type Session = {
  userId: string;
};

export type OnboardingState = 'unknown' | 'needed' | 'done';

type SessionContextValue = {
  session: Session | null;
  /** `needed` only for a new account that has not finished the tour. */
  onboarding: OnboardingState;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
  finishOnboarding: () => Promise<void>;
  /** Mark this account as unfinished and show the tour again. */
  replayOnboarding: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

/** Session backed by Firebase Auth. The user profile lives in Firestore users/{uid}. */
export function SessionProvider({ children }: PropsWithChildren) {
  const user = useAuthUser();
  const [onboardingFor, setOnboardingFor] = useState<{ userId: string; status: 'needed' | 'done' } | null>(null);
  const finishedOnboarding = useRef(false);
  // Unknown until this user's profile has been read, so a previous account can't leak through.
  const onboarding: OnboardingState = !user || onboardingFor?.userId !== user.uid ? 'unknown' : onboardingFor.status;

  useEffect(() => {
    if (!user) {
      finishedOnboarding.current = false;
      return;
    }

    let active = true;
    const userId = user.uid;
    const load = async () => {
      // Signup writes the profile just after auth resolves, so the first read can miss it.
      for (let attempt = 0; attempt < 8; attempt++) {
        try {
          const status = await api.users.onboardingStatus({ userId });
          if (!active) return;
          if (status === 'missing') {
            await new Promise((resolve) => setTimeout(resolve, 200));
            continue;
          }
          const next = status === 'needed' && !finishedOnboarding.current ? 'needed' : 'done';
          setOnboardingFor({ userId, status: next });
          return;
        } catch (error) {
          console.warn('[Onboarding] Could not read onboarding status.', error);
          if (active) setOnboardingFor({ userId, status: 'done' });
          return;
        }
      }
      if (active) setOnboardingFor({ userId, status: 'done' });
    };
    void load();
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const restoreAutoCrumbSetting = async () => {
      try {
        const actor = { userId: user.uid };
        const preferences = await api.preferences.get(actor, user.uid);
        if (!active) return;
        const enabled = preferences?.autoCrumbsEnabled ?? false;
        await updateAutoCrumbConfig({ enabled });
        if (enabled && (await resumeAutoCrumbTracking())) {
          await logAutoCrumbLocationAfterSignIn();
        }
      } catch (error) {
        console.warn('[AutoCrumb] Could not restore the account setting after sign-in.', error);
      }
    };
    void restoreAutoCrumbSetting();
    return () => {
      active = false;
    };
  }, [user]);

  const value = useMemo<SessionContextValue>(
    () => ({
      session: user ? { userId: user.uid } : null,
      onboarding,
      signIn: async (email, password) => {
        await fbSignIn(email, password);
      },
      signUp: async (email, password, name) => {
        await fbSignUp(email, password, name);
      },
      signOut: async () => {
        // Stop device-level tracking before ending the account session, so a
        // later user on this device cannot inherit an open stay.
        const cleanupErrors: unknown[] = [];
        try {
          await stopAutoCrumbTracking();
        } catch (error) {
          cleanupErrors.push(error);
        }
        try {
          await resetAutoCrumbSession();
        } catch (error) {
          cleanupErrors.push(error);
        }
        if (cleanupErrors.length) {
          console.warn('[AutoCrumb] Could not fully clean up tracking during sign-out.', cleanupErrors);
        }
        await fbSignOut();
      },
      finishOnboarding: async () => {
        if (!user) return;
        finishedOnboarding.current = true;
        try {
          await api.users.finishOnboarding({ userId: user.uid });
          setOnboardingFor({ userId: user.uid, status: 'done' });
        } catch (error) {
          finishedOnboarding.current = false;
          throw error;
        }
      },
      replayOnboarding: async () => {
        if (!user) return;
        await api.users.resetOnboarding({ userId: user.uid });
        finishedOnboarding.current = false;
        setOnboardingFor({ userId: user.uid, status: 'needed' });
      },
    }),
    [onboarding, user],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = use(SessionContext);
  if (!value) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return value;
}
