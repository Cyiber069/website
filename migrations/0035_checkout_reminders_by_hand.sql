-- The owner sends checkout reminders by hand, as a send list pasted into ACX Details (2026-12-28). The agent's own
-- reminder message goes back to not approved, so the daily run only tells the owner who left a checkout, and one
-- it had queued and not sent yet is dropped.
UPDATE settings SET value = json_set(value, '$.template.approved', json('false')) WHERE key = 'recovery' AND json_valid(value) AND json_extract(value, '$.template.approved') IS NOT NULL;
UPDATE outbox SET status = 'cancelled', last_error = 'checkout reminders are sent by hand now' WHERE source = 'recovery' AND status IN ('pending', 'review');
UPDATE checkouts SET status = 'new', outbox_id = NULL WHERE status = 'queued';
