import React, { createContext, useContext, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import type { ElectricianTraining } from '../lib/gemini-config';

type ElectricianProfile = {
  id: string;
  business_name: string;
  contact_name: string;
  phone: string | null;
  email: string;
  slug: string;
  logo_url: string | null;
  service_area: string | null;
};

type TrainingData = {
  hourly_rate: number | null;
  deposit_type: 'fixed' | 'percentage';
  deposit_value: number;
  services: Array<{
    name: string;
    price_low: number;
    price_high: number;
    duration_hours: number;
  }>;
  custom_instructions: string | null;
  services_offered: Record<string, boolean>;
  service_area: string | null;
  certifications: string[];
  vat_registered: boolean;
  pricing_adjustment: number | null;
  certification_body: string | null;
};

type GuestContextType = {
  electrician: ElectricianProfile | null;
  training: TrainingData | null;
  isGuest: boolean;
  loading: boolean;
  error: string | null;
  loadElectricianBySlug: (slug: string) => Promise<boolean>;
  getGeminiTraining: () => ElectricianTraining | undefined;
  clearGuest: () => void;
};

const GuestContext = createContext<GuestContextType | undefined>(undefined);

export function GuestProvider({ children }: { children: React.ReactNode }) {
  const [electrician, setElectrician] = useState<ElectricianProfile | null>(null);
  const [training, setTraining] = useState<TrainingData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadElectricianBySlug = useCallback(async (slug: string): Promise<boolean> => {
    setLoading(true);
    setError(null);

    const { data: electricianData, error: electricianError } = await supabase
      .from('electricians')
      .select('*')
      .eq('slug', slug)
      .single();

    if (electricianError || !electricianData) {
      setError('Electrician not found. Please check the link and try again.');
      setLoading(false);
      return false;
    }

    setElectrician(electricianData);

    const { data: trainingData } = await supabase
      .from('ai_training')
      .select('*')
      .eq('electrician_id', electricianData.id)
      .single();

    if (trainingData) {
      setTraining({
        hourly_rate: trainingData.hourly_rate,
        deposit_type: trainingData.deposit_type ?? 'percentage',
        deposit_value: trainingData.deposit_value ?? 50,
        services: trainingData.services ?? [],
        custom_instructions: trainingData.custom_instructions,
        services_offered: trainingData.services_offered ?? {},
        service_area: trainingData.service_area,
        certifications: trainingData.certifications ?? [],
        vat_registered: trainingData.vat_registered ?? false,
        pricing_adjustment: trainingData.pricing_adjustment ?? null,
        certification_body: trainingData.certification_body ?? null,
      });
    }

    setLoading(false);
    return true;
  }, []);

  const getGeminiTraining = useCallback((): ElectricianTraining | undefined => {
    if (!electrician || !training) return undefined;
    return {
      businessName: electrician.business_name,
      contactName: electrician.contact_name,
      hourlyRate: training.hourly_rate,
      services: training.services,
      customInstructions: training.custom_instructions,
      pricingAdjustment: training.pricing_adjustment,
    };
  }, [electrician, training]);

  const clearGuest = useCallback(() => {
    setElectrician(null);
    setTraining(null);
    setError(null);
  }, []);

  return (
    <GuestContext.Provider
      value={{
        electrician,
        training,
        isGuest: electrician !== null,
        loading,
        error,
        loadElectricianBySlug,
        getGeminiTraining,
        clearGuest,
      }}
    >
      {children}
    </GuestContext.Provider>
  );
}

export function useGuest() {
  const context = useContext(GuestContext);
  if (!context) throw new Error('useGuest must be used within GuestProvider');
  return context;
}
