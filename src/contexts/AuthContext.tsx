import React, { createContext, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { Session, User } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import { supabase } from '../lib/supabase';

WebBrowser.maybeCompleteAuthSession();

// Auto-detect scheme: uses exp:// in Expo Go, quotepilot:// in dev builds
const redirectTo = makeRedirectUri({ path: 'auth/callback' });
console.log('[Auth] OAuth redirect URI:', redirectTo);

type Electrician = {
  id: string;
  business_name: string;
  contact_name: string;
  phone: string | null;
  email: string;
  slug: string;
  logo_url: string | null;
  service_area: string | null;
  verification_status: string | null;
  stripe_account_id: string | null;
  stripe_charges_enabled: boolean;
  stripe_payouts_enabled: boolean;
  bank_last4: string | null;
};

type AiTraining = {
  hourly_rate: number | null;
  services: Array<{
    name: string;
    price_low: number;
    price_high: number;
    duration_hours: number;
  }>;
  custom_instructions: string | null;
  pricing_adjustment: number | null;
  certification_body: string | null;
  preferred_supplier: string | null;
};

type AuthContextType = {
  session: Session | null;
  user: User | null;
  electrician: Electrician | null;
  aiTraining: AiTraining | null;
  loading: boolean;
  needsProfile: boolean;
  needsOnboarding: boolean;
  isNewUser: boolean;
  signUp: (email: string, password: string, businessName: string, contactName: string) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  signInWithApple: () => Promise<{ error: string | null }>;
  signInWithOAuth: (provider: 'google' | 'facebook') => Promise<{ error: string | null }>;
  completeProfile: (businessName: string, contactName: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshTraining: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [electrician, setElectrician] = useState<Electrician | null>(null);
  const [aiTraining, setAiTraining] = useState<AiTraining | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsProfile, setNeedsProfile] = useState(false);
  const isSigningOut = React.useRef(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (isSigningOut.current) return;
      setSession(session);
      if (session?.user) {
        checkAndFetchProfile(session.user);
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (isSigningOut.current) return;
      setSession(newSession);
      if (newSession?.user) {
        checkAndFetchProfile(newSession.user);
      } else {
        setElectrician(null);
        setAiTraining(null);
        setNeedsProfile(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function checkAndFetchProfile(user: User) {
    const { data } = await supabase
      .from('electricians')
      .select('*')
      .eq('id', user.id)
      .single();

    if (data) {
      setElectrician(data);
      setNeedsProfile(false);
      fetchTraining(user.id);
      // SPT-41 — if the user arrived via an invite magic-link, claim it
      // now that we have an authenticated session. Fire-and-forget.
      claimPendingInviteIfAny();
    } else {
      // No profile row — check if this is a social auth user (Google/Apple)
      // who previously had an account that was deleted. If they have auth
      // metadata (name, email), auto-create a basic profile so they don't
      // get stuck in onboarding for an account they think already exists.
      const meta = user.user_metadata;
      const provider = user.app_metadata?.provider;
      const isSocialAuth = provider === 'google' || provider === 'apple';

      if (isSocialAuth && (meta?.full_name || meta?.name || user.email)) {
        const displayName = meta?.full_name || meta?.name || user.email?.split('@')[0] || 'User';
        const result = await createProfile(
          user.id,
          user.email || '',
          displayName,
          displayName,
        );
        if (!result.error) {
          // Profile created — re-fetch to populate state
          const { data: newProfile } = await supabase
            .from('electricians')
            .select('*')
            .eq('id', user.id)
            .single();
          if (newProfile) {
            setElectrician(newProfile);
            setNeedsProfile(false);
            fetchTraining(user.id);
            return;
          }
        }
      }

      setNeedsProfile(true);
    }
  }

  // SPT-41 — if a referral invite_token was stashed by the deep-link handler
  // before signup, call the claim-invite edge function now that we have an
  // authenticated session. Shows an alert on success so the user knows the
  // referred lead has landed in their Jobs tab.
  async function claimPendingInviteIfAny() {
    try {
      const AS = require('@react-native-async-storage/async-storage').default;
      const token = await AS.getItem('pending_invite_token');
      if (!token) return;
      await AS.removeItem('pending_invite_token');
      const { data, error } = await supabase.functions.invoke('claim-invite', {
        body: { invite_token: token },
      });
      if (error) {
        // SPT-75 — unwrap the real server error instead of logging the
        // generic "non-2xx" message.
        const { unwrapInvokeError } = require('../lib/invoke-errors');
        const detail = await unwrapInvokeError(error);
        console.warn('[AuthContext] claim-invite failed:', detail);
        return;
      }
      if (data?.ok) {
        const { Alert } = require('react-native');
        Alert.alert(
          'Referred lead claimed',
          `${data.referrer_name} passed a lead to you — it's now in your Jobs tab.`,
        );
      } else if (data?.error) {
        const { Alert } = require('react-native');
        Alert.alert("Couldn't claim invite", data.error);
      }
    } catch (e) {
      console.warn('[AuthContext] claimPendingInvite error:', (e as Error).message);
    }
  }

  async function fetchTraining(userId: string) {
    const { data } = await supabase
      .from('ai_training')
      .select('*')
      .eq('electrician_id', userId)
      .single();
    if (data) {
      setAiTraining({
        hourly_rate: data.hourly_rate,
        services: data.services ?? [],
        custom_instructions: data.custom_instructions,
        pricing_adjustment: data.pricing_adjustment ?? null,
        certification_body: data.certification_body ?? null,
        preferred_supplier: data.preferred_supplier ?? null,
      });
    }
  }

  async function signUp(
    email: string,
    password: string,
    businessName: string,
    contactName: string,
  ): Promise<{ error: string | null }> {
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (authError) return { error: authError.message };
    if (!authData.user) return { error: 'Sign up failed' };

    // When email confirmation is enabled, signUp returns no session.
    // Try to sign in — if it fails (email not confirmed), that's OK.
    // We still create the profile using the anon insert policy and
    // proceed to the "confirm your email" screen.
    if (!authData.session) {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      // "Email not confirmed" is expected — not a real error
      if (signInError && !signInError.message.toLowerCase().includes('not confirmed')) {
        return { error: signInError.message };
      }
    }

    const result = await createProfile(authData.user.id, email, businessName, contactName);
    return result;
  }

  async function createProfile(
    userId: string,
    email: string,
    businessName: string,
    contactName: string,
  ): Promise<{ error: string | null }> {
    const slug = businessName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const { error: profileError } = await supabase.from('electricians').insert({
      id: userId,
      business_name: businessName,
      contact_name: contactName,
      email,
      slug: `${slug}-${Date.now().toString(36)}`,
    });

    if (profileError) return { error: profileError.message };

    // SPT-72 — don't seed an ai_training row here. The client-side
    // learning writes (updateLearningFromJob, recordPricingCalibration)
    // both use upsert, so the row is created lazily on first write.
    // The previous seed insert was fragile under session-timing races
    // and blocked every new signup when RLS fired before the JWT was
    // fully attached to the request.

    await checkAndFetchProfile({ id: userId } as User);
    return { error: null };
  }

  async function signIn(
    email: string,
    password: string,
  ): Promise<{ error: string | null }> {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return { error: null };
  }

  // SPT-61 — email/password users couldn't recover a forgotten password.
  // Sends a Supabase-hosted reset link; the user clicks through to pick a
  // new password. The `redirectTo` points back into the app so once Supabase
  // completes the reset, the user lands on the login screen again.
  async function resetPassword(email: string): Promise<{ error: string | null }> {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectTo,
    });
    if (error) return { error: error.message };
    return { error: null };
  }

  async function signInWithApple(): Promise<{ error: string | null }> {
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      if (!credential.identityToken) {
        return { error: 'No identity token returned from Apple.' };
      }

      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken,
      });

      if (error) return { error: error.message };

      // Apple only provides fullName on the FIRST sign-in — capture it now
      const givenName = credential.fullName?.givenName;
      const familyName = credential.fullName?.familyName;
      if (givenName || familyName) {
        const fullName = [givenName, familyName].filter(Boolean).join(' ');
        await supabase.auth.updateUser({
          data: { full_name: fullName },
        });
      }

      return { error: null };
    } catch (e: any) {
      if (e.code === 'ERR_REQUEST_CANCELED') return { error: null };
      return { error: e.message || 'Apple sign in failed' };
    }
  }

  async function signInWithOAuth(provider: 'google' | 'facebook'): Promise<{ error: string | null }> {
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          skipBrowserRedirect: true,
          queryParams: { prompt: 'select_account' },
        },
      });

      if (error || !data?.url) return { error: error?.message || 'Failed to start sign in' };

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

      if (result.type === 'success' && result.url) {
        const url = new URL(result.url);
        // Tokens can be in hash fragment or query params
        const params = new URLSearchParams(
          url.hash ? url.hash.substring(1) : url.search.substring(1)
        );
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');

        if (accessToken && refreshToken) {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessionError) return { error: sessionError.message };
        }
      }

      return { error: null };
    } catch (e: any) {
      return { error: e.message || `${provider} sign in failed` };
    }
  }

  async function completeProfile(
    businessName: string,
    contactName: string,
  ): Promise<{ error: string | null }> {
    if (!session?.user) return { error: 'Not signed in' };
    const email = session.user.email || '';
    return createProfile(session.user.id, email, businessName, contactName);
  }

  async function signOut() {
    // Block listener from restoring session
    isSigningOut.current = true;

    // Clear React state
    setSession(null);
    setElectrician(null);
    setAiTraining(null);
    setNeedsProfile(false);

    // Clear ALL AsyncStorage — removes stale onboarding flags, role,
    // session tokens, help keys, and any other cached data. This ensures
    // a completely fresh state on next login (critical after account
    // deletion so re-registration doesn't see ghost data).
    try {
      const AS = require('@react-native-async-storage/async-storage').default;
      await AS.clear();
    } catch {}

    // Clear cached API keys
    try {
      const { clearKeyCache } = require('../lib/api-keys');
      clearKeyCache();
    } catch {}

    // Tell Supabase
    try { await supabase.auth.signOut({ scope: 'local' }); } catch {}

    // Allow listener again after everything is cleared
    isSigningOut.current = false;
  }

  async function refreshProfile() {
    if (session?.user) await checkAndFetchProfile(session.user);
  }

  async function refreshTraining() {
    if (session?.user) await fetchTraining(session.user.id);
  }

  // Onboarding is needed when profile exists but training hasn't been configured
  const needsOnboarding = !!electrician && !!aiTraining && aiTraining.hourly_rate === null;

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        electrician,
        aiTraining,
        loading,
        needsProfile,
        needsOnboarding,
        // SPT-54 — synchronous signal for "is this user within their first
        // 10 minutes on the account". Used by tab-root screens to decide
        // whether to auto-open the help walkthrough, replacing an async
        // AsyncStorage pre-seed that had a race with the screen's useEffect.
        isNewUser: (() => {
          const createdAt = session?.user?.created_at;
          if (!createdAt) return false;
          return Date.now() - new Date(createdAt).getTime() < 10 * 60 * 1000;
        })(),
        signUp,
        signIn,
        resetPassword,
        signInWithApple,
        signInWithOAuth,
        completeProfile,
        signOut,
        refreshProfile,
        refreshTraining,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
