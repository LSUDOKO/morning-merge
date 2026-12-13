-- Letters to the editor: a reader's question about an edition and the newsroom's answer.
-- Stored so each answer is paid for once and every later reader sees it.
CREATE TABLE letters (
  id SERIAL PRIMARY KEY,
  edition_id INTEGER NOT NULL REFERENCES editions(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  cost_usd NUMERIC(10,6) NOT NULL DEFAULT 0,
  asked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX letters_edition_idx ON letters (edition_id, asked_at);
