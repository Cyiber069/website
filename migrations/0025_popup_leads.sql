-- Numbers left on the website's £30 unlock popup. They arrive as Shopify contact form emails (src/sales/popup.ts).
CREATE TABLE IF NOT EXISTS popup_leads (
  phone TEXT PRIMARY KEY,               -- E.164
  country TEXT,
  looking_at TEXT,
  consent INTEGER NOT NULL DEFAULT 0,   -- 1 when they ticked "Text or WhatsApp me deals too"
  status TEXT NOT NULL DEFAULT 'new',   -- new, queued, skipped
  skip_reason TEXT,
  received_at INTEGER NOT NULL,
  queued_at INTEGER
);
