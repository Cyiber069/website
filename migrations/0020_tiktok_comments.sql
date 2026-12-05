-- TikTok comments tab (src/tiktok/comments.ts): one row per comment the laptop saw under the shop's own videos.
-- status: seen (waiting, a candidate when needs_reply = 1) | skipped | queued (sent to the laptop) | posted | failed | unclear.
-- acted_at: when the reply was handed to the laptop; the 15% share and the caps count rows by it.
CREATE TABLE IF NOT EXISTS tt_comments (
  id TEXT PRIMARY KEY,
  handle TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL DEFAULT '',
  video_id TEXT,
  video_caption TEXT,
  created_at INTEGER,
  kind TEXT,
  needs_reply INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'seen',
  reply TEXT,
  reason TEXT,
  device_id TEXT,
  seen_at INTEGER NOT NULL,
  acted_at INTEGER,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS tt_comments_seen ON tt_comments (seen_at DESC);
CREATE INDEX IF NOT EXISTS tt_comments_acted ON tt_comments (acted_at) WHERE acted_at IS NOT NULL;
