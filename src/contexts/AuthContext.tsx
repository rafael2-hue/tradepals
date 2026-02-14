import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

type Electrician = {
  id: string;
  business_name: string;
  contact_name: string;
  phone: string | null;
  email: string;
  slug: string;
  logo_url: string | null;
  service_area: string | null;
};

type AiTraining = {
  hourly_rate: number | null;
  callout_fee: number | null;
  deposit_type: 'fixed' | 'percentage';
  deposit_value: number;
  services: Array<{
    name: string;
    price_low: number;
    price_high: number;
    duration_hours: number;
  }>;
  custom_instructions: string | null;
};

type AuthContextType = {
  session: Session | null;
  user: User | null;
  electrician: Electrician | null;
  aiTraining: AiTraining | null;
  loading: boolean;
  signUp: (email: string, password: string, businessName: string, contactName: string) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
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

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        fetchProfile(session.user.id);
        fetchTraining(session.user.id);
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session?.user) {
        fetchProfile(session.user.id);
        fetchTraining(session.user.id);
      } else {
        setElectrician(null);
        setAiTraining(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function fetchProfile(userId: string) {
    const { data } = await supabase
      .from('electricians')
      .select('*')
      .eq('id', userId)
      .single();
    if (data) setElectrician(data);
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
        callout_fee: data.callout_fee,
        deposit_type: data.deposit_type ?? 'percentage',
        deposit_value: data.deposit_value ?? 50,
        services: data.services ?? [],
        custom_instructions: data.custom_instructions,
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

    const slug = businessName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const { error: profileError } = await supabase.from('electricians').insert({
      id: authData.user.id,
      business_name: businessName,
      contact_name: contactName,
      email,
      slug: `${slug}-${Date.now().toString(36)}`,
    });

    if (profileError) return { error: profileError.message };

    const { error: trainingError } = await supabase.from('ai_training').insert({
      electrician_id: authData.user.id,
      services: [],
    });

    if (trainingError) return { error: trainingError.message };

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

  async function signOut() {
    await supabase.auth.signOut();
    setElectrician(null);
    setAiTraining(null);
  }

  async function refreshProfile() {
    if (session?.user) await fetchProfile(session.user.id);
  }

  async function refreshTraining() {
    if (session?.user) await fetchTraining(session.user.id);
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        electrician,
        aiTraining,
        loading,
        signUp,
        signIn,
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
