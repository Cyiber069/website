-- "Are you AI or a real person" (owner, 2026-12-20): the agent never answers that one. It stays quiet and the owner answers.
INSERT INTO settings (key, value, updated_at) VALUES ('voice', '{"bot_question_policy":"escalate"}', CAST(strftime('%s', 'now') AS INTEGER) * 1000)
  ON CONFLICT(key) DO UPDATE SET value = json_set(settings.value, '$.bot_question_policy', 'escalate'), updated_at = excluded.updated_at;
