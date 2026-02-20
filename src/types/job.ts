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
  paymentStatus: 'unpaid' | 'held' | 'captured' | 'released' | 'refunded';
  paymentIntentId?: string;
  amountPaid?: number;
  commissionAmount?: number;
  commissionRate?: number;
  createdAt: number;
  completedAt?: number;
  source: 'live' | 'manual';
  customerPhone?: string;
  customerEmail?: string;
};
