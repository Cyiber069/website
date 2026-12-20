-- The owner sends the first WhatsApp message to website popup numbers by hand (2026-12-20).
-- An opener the agent had queued and not sent yet is dropped, so nobody is messaged twice.
UPDATE outbox SET status = 'cancelled', last_error = 'popup numbers are messaged by hand now' WHERE ref_id LIKE 'lead:%' AND status IN ('pending', 'leased', 'review');
