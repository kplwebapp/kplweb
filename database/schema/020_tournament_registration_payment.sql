-- Tournament registration fee + payment tracking (admin verifies before confirming).

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS requires_payment BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS registration_fee NUMERIC(10, 2),
  ADD COLUMN IF NOT EXISTS payment_upi_id VARCHAR(100),
  ADD COLUMN IF NOT EXISTS payment_account_name VARCHAR(200),
  ADD COLUMN IF NOT EXISTS payment_account_details TEXT;

COMMENT ON COLUMN events.requires_payment IS
  'When true, players must pay the registration fee before admin can confirm registration.';
COMMENT ON COLUMN events.registration_fee IS
  'Fee amount in INR when requires_payment is true.';

ALTER TABLE tournament_registrations
  ADD COLUMN IF NOT EXISTS payment_required BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS payment_amount NUMERIC(10, 2),
  ADD COLUMN IF NOT EXISTS payment_status VARCHAR(30) NOT NULL DEFAULT 'NOT_REQUIRED',
  ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50),
  ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(200),
  ADD COLUMN IF NOT EXISTS payment_provider_order_id VARCHAR(100),
  ADD COLUMN IF NOT EXISTS payment_provider_payment_id VARCHAR(100),
  ADD COLUMN IF NOT EXISTS payment_submitted_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS payment_confirmed_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS payment_confirmed_by INTEGER REFERENCES users(user_id),
  ADD COLUMN IF NOT EXISTS admin_note TEXT;

COMMENT ON COLUMN tournament_registrations.payment_status IS
  'NOT_REQUIRED | AWAITING_PAYMENT | PAYMENT_SUBMITTED | PAYMENT_CONFIRMED | PAYMENT_REJECTED';
COMMENT ON COLUMN tournament_registrations.status IS
  'PENDING_APPROVAL | CONFIRMED | REJECTED (legacy REGISTERED treated as CONFIRMED)';

-- Existing free registrations stay visible as confirmed.
UPDATE tournament_registrations
SET status = 'CONFIRMED'
WHERE status = 'REGISTERED';
