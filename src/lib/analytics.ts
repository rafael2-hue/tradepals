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

export function trackInvoiceSent(posthog: any, amount: number): void {
  posthog?.capture('invoice_sent', { amount });
}

export function trackInvoicePaid(posthog: any, amount: number): void {
  posthog?.capture('invoice_paid', { amount });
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
