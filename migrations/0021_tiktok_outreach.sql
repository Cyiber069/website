-- TikTok creator outreach (src/tiktok/outreach.ts): people who post ebike videos, found by search, vetted on
-- their profile and sent one first message offering a sponsorship. One row per creator, ever.
CREATE TABLE IF NOT EXISTS tt_creators (
  handle TEXT PRIMARY KEY,                 -- TikTok unique id, lower case, no @
  uid TEXT,                                -- numeric user id from the profile, once vetted
  nickname TEXT NOT NULL DEFAULT '',       -- display name
  followers INTEGER,
  videos INTEGER,
  term TEXT NOT NULL DEFAULT '',           -- the search term that found them ('' = added by the owner)
  video_url TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'found',    -- found | vetted | approved | sending | sent | pending_request | skipped | failed | replied
  reason TEXT NOT NULL DEFAULT '',         -- why skipped or failed, in plain words
  sent_text TEXT,                          -- the message as it was typed
  created_at INTEGER NOT NULL,
  vetted_at INTEGER,
  sent_at INTEGER,                         -- when the send was handed to the laptop
  replied_at INTEGER,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS tt_creators_uid ON tt_creators (uid);
CREATE INDEX IF NOT EXISTS tt_creators_status ON tt_creators (status, created_at);
CREATE INDEX IF NOT EXISTS tt_creators_sent ON tt_creators (sent_at);
