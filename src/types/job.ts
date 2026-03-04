import { Quote } from './quote';
import { EquipmentHighlight } from './detection';

export type ConversationMessage = {
  id: string;
  role: 'user' | 'ai' | 'system';
  text: string;
  timestamp: number;
};

export type Job = {
  id: string;
  conversation: ConversationMessage[];
  quote: Quote;
  equipment: EquipmentHighlight[];
  /**
   * Payment status flow:
   * - 'unpaid'   — quote generated, no payment yet
   * - 'captured' — deposit paid (card charged immediately)
   * - 'released' — job marked complete by electrician (no fund movement, just status)
   * - 'held'     — legacy: deposit was authorised but not charged (old flow)
   * - 'refunded' — payment was refunded
   */
  paymentStatus: 'unpaid' | 'held' | 'captured' | 'released' | 'refunded';
  paymentIntentId?: string;
  amountPaid?: number;
  commissionAmount?: number;
  commissionRate?: number;
  createdAt: number;
  completedAt?: number;
  source: 'live' | 'manual' | 'voice';
  customerPhone?: string;
  customerEmail?: string;
};
