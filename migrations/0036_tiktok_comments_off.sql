-- The owner asked to close the TikTok comments tab (2026-12-29). Replying to comments is switched off, which makes
-- the laptop close the tab it opened. The switch on the Comments screen turns it back on.
UPDATE settings SET value = json_set(value, '$.enabled', json('false')) WHERE key = 'comments' AND json_valid(value) AND json_extract(value, '$.enabled') IS NOT NULL;
