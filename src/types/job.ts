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
   * - 'captured'   — legacy: deposit paid (card charged)
   * - 'released'   — legacy: job marked complete
   * - 'held'       — legacy: deposit was authorised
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
};
