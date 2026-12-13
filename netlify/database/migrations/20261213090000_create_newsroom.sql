-- A desk is one repository the paper covers.
CREATE TABLE desks (
  id SERIAL PRIMARY KEY,
  owner TEXT NOT NULL,
  repo TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,              -- lower(owner/repo)
  description TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One edition per desk per UTC day. Printed once, read from here forever after.
CREATE TABLE editions (
  id SERIAL PRIMARY KEY,
  desk_id INTEGER NOT NULL REFERENCES desks(id) ON DELETE CASCADE,
  edition_date DATE NOT NULL,
  issue_no INTEGER NOT NULL,
  headline TEXT NOT NULL,
  facts JSONB NOT NULL,                   -- what GitHub reported (the source of every number and link)
  copy JSONB NOT NULL,                    -- what the desks wrote
  press JSONB NOT NULL,                   -- who wrote it: model, tokens, cost per desk
  cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0,
  search_text TEXT NOT NULL DEFAULT '',
  tsv tsvector GENERATED ALWAYS AS (to_tsvector('english', search_text)) STORED,
  printed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (desk_id, edition_date)
);

CREATE INDEX editions_tsv_idx ON editions USING GIN (tsv);
CREATE INDEX editions_printed_at_idx ON editions (printed_at DESC);
