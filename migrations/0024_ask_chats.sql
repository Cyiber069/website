-- Ask the agent: the owner's chat with the agent, one row per day, so it is still there when the screen opens again.
CREATE TABLE IF NOT EXISTS ask_chats (day TEXT PRIMARY KEY, chat TEXT NOT NULL, updated_at INTEGER NOT NULL);
