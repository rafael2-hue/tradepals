// Custom event helpers — use with the usePostHog() hook from PostHogProvider
// PostHog is initialized via PostHogProvider in App.tsx (not here)

export function trackSignUp(posthog: any, method: 'email' | 'apple' | 'google' | 'facebook'): void {
  posthog?.capture('signup_completed', { method });
}

export function trackLogin(posthog: any, method: 'email' | 'apple' | 'google' | 'facebook'): void {
  posthog?.capture('login_completed', { method });
}

export function trackQuoteCreated(posthog: any, source: 'voice' | 'manual' | 'live'): void {
  posthog?.capture('quote_created', { source });
}

export function trackOfficialQuoteCreated(posthog: any): void {
  posthog?.capture('official_quote_created');
}

export function trackInvoiceSent(
  posthog: any,
  props: {
    amount: number;
    with_payment_link: boolean;
    method?: 'email' | 'sms' | 'link' | 'apple_pay_in_person';
    stripe_attempts?: number;
  },
): void {
  posthog?.capture('invoice_sent', props);
}

export function trackInvoicePaid(posthog: any, amount: number): void {
  posthog?.capture('invoice_paid', { amount });
}

/**
 * Fires when the Stripe Checkout session creation fails and the caller falls
 * back to sending the invoice without an online payment link. Crucial for
 * monitoring: if this event fires often, we're losing commission revenue.
 */
export function trackStripeCheckoutFailed(
  posthog: any,
  props: {
    attempts: number;
    error: string;
    amount: number;
  },
): void {
  posthog?.capture('stripe_checkout_failed', props);
}

export function trackSubscriptionUpgraded(posthog: any, tier: string, period: string): void {
  posthog?.capture('subscription_upgraded', { tier, period });
}

export function trackJobBooked(posthog: any): void {
  posthog?.capture('job_booked');
}

export function trackAccountDeleted(posthog: any): void {
  posthog?.capture('account_deleted');
}
