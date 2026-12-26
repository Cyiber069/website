-- Checkout reminders move to 20:00 UK time, 10pm in South Africa while the UK is on winter time (owner, 2026-12-26).
UPDATE settings SET value = json_set(value, '$.send_hour_london', 20), updated_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE key = 'recovery';
