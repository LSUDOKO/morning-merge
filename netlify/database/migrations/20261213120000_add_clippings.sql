-- Readers clip the stories that matter to them. A clipping is a counter per story, nothing about the reader.
CREATE TABLE clippings (
  edition_id INTEGER NOT NULL REFERENCES editions(id) ON DELETE CASCADE,
  ref TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  clips INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (edition_id, ref)
);
