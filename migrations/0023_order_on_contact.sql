-- The customer's order number, kept on their contact when the agent messages them about an order (owner, 2026-12-17).
ALTER TABLE contacts ADD COLUMN order_name TEXT;
