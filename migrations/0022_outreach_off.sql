-- The owner messages creators by hand now (2026-12-07): outreach is switched off and its screen is gone from the menu.
UPDATE settings SET value = json_set(value, '$.enabled', json('false')) WHERE key = 'outreach' AND json_valid(value);
