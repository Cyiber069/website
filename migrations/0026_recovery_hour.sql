-- Checkout reminders move to 18:00 UK time, 8pm in South Africa (owner, 2026-12-20). Only where the hour is still the old default.
UPDATE settings SET value = json_set(value, '$.send_hour_london', 18) WHERE key = 'recovery' AND json_extract(value, '$.send_hour_london') = 20;
