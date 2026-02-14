import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useGuest } from '../contexts/GuestContext';
import type { ElectricianTraining, AILearningData } from '../lib/gemini-config';
import { loadLearningData } from '../lib/learning';

/**
 * Provides electrician context that works in both modes:
 * - Electrician is logged in -> uses AuthContext data
 * - Customer is in guest mode -> uses GuestContext data
 *
 * Screens use this instead of useAuth() directly when they need
 * electrician profile/training data for AI sessions.
 */
export function useElectricianContext() {
  const auth = useAuth();
  const guest = useGuest();

  const isGuestMode = guest.isGuest;

  const electricianId = isGuestMode
    ? guest.electrician?.id ?? null
    : auth.user?.id ?? null;

  const businessName = isGuestMode
    ? guest.electrician?.business_name ?? null
    : auth.electrician?.business_name ?? null;

  const contactName = isGuestMode
    ? guest.electrician?.contact_name ?? null
    : auth.electrician?.contact_name ?? null;

  const depositType: 'fixed' | 'percentage' = isGuestMode
    ? guest.training?.deposit_type ?? 'percentage'
    : auth.aiTraining?.deposit_type ?? 'percentage';

  const depositValue: number = isGuestMode
    ? guest.training?.deposit_value ?? 50
    : auth.aiTraining?.deposit_value ?? 50;

  const [learningData, setLearningData] = useState<AILearningData | null>(null);

  useEffect(() => {
    if (!electricianId) return;
    let stale = false;
    loadLearningData(electricianId).then((data) => {
      if (!stale && data) setLearningData(data);
    });
    return () => {
      stale = true;
    };
  }, [electricianId]);

  const geminiTraining: ElectricianTraining | undefined = isGuestMode
    ? guest.getGeminiTraining()
    : auth.electrician
      ? {
          businessName: auth.electrician.business_name,
          contactName: auth.electrician.contact_name,
          hourlyRate: auth.aiTraining?.hourly_rate ?? null,
          calloutFee: auth.aiTraining?.callout_fee ?? null,
          services: auth.aiTraining?.services ?? [],
          customInstructions: auth.aiTraining?.custom_instructions ?? null,
        }
      : undefined;

  return {
    isGuestMode,
    electricianId,
    businessName,
    contactName,
    depositType,
    depositValue,
    geminiTraining,
    learningData,
  };
}
