// SPT-175 — local auto-save for in-flight invoice/quote forms.
//
// Persists OfficialQuoteScreen form state to AsyncStorage on every
// edit so the user doesn't lose work if they cancel mid-flow,
// background the app, or get a phone call. Drafts expire after 7 days
// to avoid stale data on a fresh attempt.

import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY_PREFIX = 'tradepals.draft.officialQuote.';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export type OfficialQuoteDraft = {
  // Shape mirrors the editable state in OfficialQuoteScreen — same
  // names so we can spread back in directly.
  customerName: string;
  // SPT-247 — contact details were missing from the local draft, so a
  // user typing an email/phone/address and backing out within the
  // 1500ms server-persist debounce would see the values vanish on
  // remount (server hadn't yet caught up; AsyncStorage didn't have
  // them). Now mirrored locally alongside customerName.
  customerAddress?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerAddressVerified?: boolean;
  customerLat?: number;
  customerLng?: number;
  jobSummary: string;
  notes: string;
  lineItems: Array<{
    id: string;
    description?: string;
    estimated_cost?: number;
    quantity?: number;
  }>;
  materials: Array<{
    id: string;
    name?: string;
    estimated_cost?: number;
    quantity?: number;
    supplier_suggestions?: any[];
  }>;
  partsAllocation: Record<string, string>;
  signatureDataUrl?: string;
  savedAt: number;
};

function keyFor(jobId: string) {
  return `${KEY_PREFIX}${jobId}`;
}

export async function saveDraft(
  jobId: string,
  state: Omit<OfficialQuoteDraft, 'savedAt'>,
): Promise<void> {
  try {
    const payload: OfficialQuoteDraft = { ...state, savedAt: Date.now() };
    await AsyncStorage.setItem(keyFor(jobId), JSON.stringify(payload));
  } catch (err) {
    // Auto-save is best-effort. Failures here would mean the user
    // would lose work on a crash, but they aren't user-facing right
    // now — we'd rather drop a save than disrupt the form.
    console.warn('[quote-drafts] saveDraft failed:', (err as Error).message);
  }
}

export async function loadDraft(jobId: string): Promise<OfficialQuoteDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(keyFor(jobId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfficialQuoteDraft;
    if (!parsed.savedAt || Date.now() - parsed.savedAt > MAX_AGE_MS) {
      // Stale — drop it.
      AsyncStorage.removeItem(keyFor(jobId)).catch(() => {});
      return null;
    }
    return parsed;
  } catch (err) {
    console.warn('[quote-drafts] loadDraft failed:', (err as Error).message);
    return null;
  }
}

export async function clearDraft(jobId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(keyFor(jobId));
  } catch (err) {
    console.warn('[quote-drafts] clearDraft failed:', (err as Error).message);
  }
}
