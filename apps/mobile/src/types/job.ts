import { Quote, PartsAllocation } from './quote';
import { EquipmentHighlight } from './detection';

export type ConversationMessage = {
  id: string;
  role: 'user' | 'ai' | 'system';
  text: string;
  timestamp: number;
};

export type QuoteStage = 'estimate' | 'final';
export type InvoiceStatus = 'none' | 'sent' | 'paid';

export type Job = {
  id: string;
  conversation: ConversationMessage[];
  quote: Quote;
  equipment: EquipmentHighlight[];
  /**
   * Payment status flow:
   * - 'unpaid'     — quote generated, no payment yet
   * - 'requested'  — customer booked the job (no payment taken)
   * - 'accepted'   — electrician accepted the job
   * - 'invoiced'   — invoice sent to customer
   * - 'paid'       — invoice paid
   * - 'captured'   — legacy (kept for old data)
   * - 'released'   — legacy (kept for old data)
   * - 'held'       — legacy (kept for old data)
   * - 'refunded'   — payment was refunded
   */
  paymentStatus: 'unpaid' | 'requested' | 'accepted' | 'invoiced' | 'paid' | 'held' | 'captured' | 'released' | 'refunded';
  paymentIntentId?: string;
  amountPaid?: number;
  commissionAmount?: number;
  commissionRate?: number;
  createdAt: number;
  completedAt?: number;
  source: 'live' | 'manual' | 'voice';
  customerPhone?: string;
  customerEmail?: string;
  quoteStage: QuoteStage;
  invoiceAmount?: number;
  invoiceSentAt?: number;
  invoicePaidAt?: number;
  invoiceStatus: InvoiceStatus;
  officialQuote?: Quote;
  partsAllocation?: PartsAllocation;
  customerPhotos?: string[];
  customerPushToken?: string;
  /** SPT-41 — electrician who originally owned this lead before referring it. */
  referredBy?: string;
  /** SPT-78 — persisted Stripe Checkout URL so resends reuse the existing session instead of minting a new one. */
  paymentUrl?: string;
  /**
   * SPT-120 — verified address coords from the AddressAutocomplete picker.
   * When `customerAddressVerified` is true, JobDetail's map renders from
   * these coords instantly. Otherwise it falls back to runtime geocoding
   * the free-text address.
   */
  customerLat?: number;
  customerLng?: number;
  customerAddressVerified?: boolean;
};
