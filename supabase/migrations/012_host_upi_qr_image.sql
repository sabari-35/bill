-- 012_host_upi_qr_image.sql
-- Store the host's uploaded UPI QR image directly in the database

ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS host_qr_url TEXT;

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS upi_qr_url TEXT;
