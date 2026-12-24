-- "Are you a robot" no longer opens an Urgent card (owner, 2026-12-24): the agent keeps helping and offers the team.
UPDATE settings SET value = json_set(value, '$.bot_question_policy', 'offer_team'), updated_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
  WHERE key = 'voice' AND json_extract(value, '$.bot_question_policy') = 'escalate';
