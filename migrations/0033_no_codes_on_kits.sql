-- Codes work on bundles and batteries only, never on a kit on its own (owner, 2026-12-27): the saved wording too.
UPDATE settings SET value = replace(value, 'kits, bundles and batteries', 'bundles and batteries') WHERE key = 'discounts';
-- Drafts that have not gone out yet. Codes already sent keep the words the customer saw.
UPDATE discount_codes SET applies_to = replace(applies_to, 'kits, bundles and batteries', 'bundles and batteries'),
  message_text = replace(message_text, 'kits, bundles and batteries', 'bundles and batteries') WHERE status = 'draft';
