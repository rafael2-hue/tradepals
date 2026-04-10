-- Add missing payment statuses used by the invoice-payment flow.
-- Legacy values (held, captured, released) kept for existing rows.

ALTER TABLE jobs DROP CONSTRAINT IF EXISTS jobs_payment_status_check;
ALTER TABLE jobs ADD CONSTRAINT jobs_payment_status_check
  CHECK (payment_status IN (
    'unpaid', 'requested', 'accepted', 'invoiced', 'paid',
    'held', 'captured', 'released', 'refunded'
  ));
