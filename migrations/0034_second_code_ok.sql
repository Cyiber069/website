-- A customer who asks to change their code gets a new one and both stay live (owner, 2026-12-28): a second code no longer waits for the owner.
UPDATE settings SET value = json_set(value, '$.one_per_customer', json('false')) WHERE key = 'discounts' AND json_valid(value);
