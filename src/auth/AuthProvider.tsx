import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { describeAuthError } from '../lib/authErrors';
import { supabase } from '../lib/supabase';
import {
  AuthContext,
  type AuthContextValue,
  type AuthResult,
  type SignUpInput,
  type SignUpResult,
} from './auth-context';

const RECOVERY_FLAG = 'auth:recovery';

function readRecoveryFlag(): boolean {
  try {
    return sessionStorage.getItem(RECOVERY_FLAG) === '1';
  } catch {
    return false;
  }
}

function writeRecoveryFlag(on: boolean): void {
  try {
    if (on) {
      sessionStorage.setItem(RECOVERY_FLAG, '1');
    } else {
      sessionStorage.removeItem(RECOVERY_FLAG);
    }
  } catch {
    // Storage can be unavailable in locked-down browsers; the in-memory flag
    // still covers the current page view.
  }
}

/**
 * Owns the Supabase session. supabase-js persists the session in localStorage
 * and refreshes tokens in the background; this provider mirrors it into React
 * state and exposes the handful of auth operations the UI needs.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [isRecovery, setIsRecovery] = useState<boolean>(readRecoveryFlag);

  useEffect(() => {
    let active = true;

    // Do not await other supabase calls inside this callback: it runs while
    // the auth client is notifying listeners and awaiting could deadlock.
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;

      setSession(nextSession);
      setInitializing(false);

      if (event === 'PASSWORD_RECOVERY') {
        writeRecoveryFlag(true);
        setIsRecovery(true);
      }

      if (event === 'SIGNED_OUT') {
        writeRecoveryFlag(false);
        setIsRecovery(false);
      }
    });

    // Safety net in case the initial event fired before this effect subscribed.
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (data.session) {
        setSession((current) => current ?? data.session);
      }
      setInitializing(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return {
      error: error ? describeAuthError(error, "We couldn't sign you in. Please try again.") : null,
    };
  }, []);

  const signUpWithEmail = useCallback(async (input: SignUpInput): Promise<SignUpResult> => {
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        data: { full_name: input.fullName.trim() },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      return {
        error: describeAuthError(error, "We couldn't create your account. Please try again."),
      };
    }

    // When "Confirm email" is enabled the account exists but no session is
    // returned until the user opens the link in their inbox.
    if (!data.session) {
      return { error: null, needsEmailConfirmation: true };
    }

    return { error: null };
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<AuthResult> => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { prompt: 'select_account' },
      },
    });
    return {
      error: error
        ? describeAuthError(error, "We couldn't start Google sign-in. Please try again.")
        : null,
    };
  }, []);

  const requestPasswordReset = useCallback(async (email: string): Promise<AuthResult> => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    return {
      error: error
        ? describeAuthError(error, "We couldn't send the reset email. Please try again.")
        : null,
    };
  }, []);

  const updatePassword = useCallback(async (password: string): Promise<AuthResult> => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      return {
        error: describeAuthError(error, "We couldn't update your password. Please try again."),
      };
    }

    writeRecoveryFlag(false);
    setIsRecovery(false);
    return { error: null };
  }, []);

  const signOut = useCallback(async (): Promise<AuthResult> => {
    // "local" ends this browser's session without signing the user out of
    // every other device they may be using.
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) {
      return {
        error: describeAuthError(error, "We couldn't sign you out. Please try again."),
      };
    }
    return { error: null };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      initializing,
      isRecovery,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      requestPasswordReset,
      updatePassword,
      signOut,
    }),
    [
      session,
      initializing,
      isRecovery,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      requestPasswordReset,
      updatePassword,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
