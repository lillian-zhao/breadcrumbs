import { createContext, use, useEffect, useMemo, type PropsWithChildren } from 'react';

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

type SessionContextValue = {
  session: Session | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

/** Session backed by Firebase Auth. The user profile lives in Firestore users/{uid}. */
export function SessionProvider({ children }: PropsWithChildren) {
  const user = useAuthUser();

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
    }),
    [user],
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
