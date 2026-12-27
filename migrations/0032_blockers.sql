-- What is stopping each customer from ordering, one row per chat (src/sales/blockers.ts; owner, 2026-12-26).
CREATE TABLE IF NOT EXISTS sales_blockers (
  conversation_id TEXT PRIMARY KEY,
  reason TEXT NOT NULL,                 -- price | fit | delivery | trust | timing | parts | other
  detail TEXT NOT NULL DEFAULT '',
  product TEXT,
  price REAL,                           -- pounds, the version they want, before any code
  delivery REAL,                        -- pounds they were told on top, 0 when free or not said
  budget REAL,                          -- pounds
  buy_when TEXT,                        -- when they plan to order, in their words
  answer TEXT,                          -- yes | no (the owner) | loss (would lose money, never asked); NULL otherwise
  off REAL,                             -- pounds off the owner said yes to
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sales_blockers_at ON sales_blockers (updated_at);

-- The follow up now asks what is stopping them, also in chats that were never sent a link.
DROP INDEX IF EXISTS conversations_followup_due;
CREATE INDEX conversations_followup_due ON conversations (last_outbound_at) WHERE followup_status IS NULL AND sales_stage IN ('interested', 'ready');

-- Follow ups were off because "just checking in" annoyed people (0017). The owner asked for this new kind. 5 hours, so a
-- WhatsApp chat from any time of day is still inside the 23 hours it may be answered in.
UPDATE settings SET value = json_set(CASE WHEN json_valid(value) THEN value ELSE '{}' END, '$.follow_ups', json('true'), '$.follow_up_hours', 5) WHERE key = 'sales';
