import { supabase } from './supabase';

export type QuoteFeedback = {
  job_id: string;
  electrician_id: string;
  quote_accuracy_rating: 'very_accurate' | 'somewhat_accurate' | 'not_accurate';
  ai_helpfulness_rating: 'yes' | 'partially' | 'no';
  free_text_feedback?: string;
};

/**
 * Submit customer feedback after job completion.
 * This feeds into analytics (NOT the AI prompt).
 */
export async function submitFeedback(
  feedback: QuoteFeedback,
): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase.from('quote_feedback').insert({
    job_id: feedback.job_id,
    electrician_id: feedback.electrician_id,
    quote_accuracy_rating: feedback.quote_accuracy_rating,
    ai_helpfulness_rating: feedback.ai_helpfulness_rating,
    free_text_feedback: feedback.free_text_feedback || null,
  });

  if (error) {
    console.error('Failed to submit feedback:', error.message);
    return { success: false, error: error.message };
  }

  return { success: true };
}
