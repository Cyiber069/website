-- The owner wants the agent to send the checkout reminders itself again, every night, two minutes apart
-- (2026-12-29, replaces the by hand rule of the 28th). Switched on here. The message still only goes out
-- once the owner approves it on the Recovery screen. Up to 10 a night now that Paxora's unfinished
-- checkouts are read too (only where the limit still was the old default of 5).
UPDATE settings SET value = json_set(value, '$.enabled', json('true'), '$.spacing_seconds', json('[120,120]')) WHERE key = 'recovery' AND json_valid(value);
UPDATE settings SET value = json_set(value, '$.daily_cap', 10) WHERE key = 'recovery' AND json_valid(value) AND json_extract(value, '$.daily_cap') = 5;
