-- What the customer is waiting for, in one line for the owner, read from the whole chat (src/pipeline/waiting.ts; owner, 2026-12-26).
ALTER TABLE urgent ADD COLUMN waiting TEXT;
-- The details the owner needs to answer it (order, product, what was promised).
ALTER TABLE urgent ADD COLUMN waiting_facts TEXT;
ALTER TABLE urgent ADD COLUMN waiting_at INTEGER;
