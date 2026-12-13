-- A letter now reserves one of five numbered slots before any model is called, so concurrent
-- readers cannot push an edition past its cap or make the newsroom pay for answers it will not print.
-- `hidden` lets the owner take a letter off the page without deleting the record.
ALTER TABLE letters ADD COLUMN slot SMALLINT;
ALTER TABLE letters ADD COLUMN hidden BOOLEAN NOT NULL DEFAULT false;

UPDATE letters l SET slot = r.n
FROM (SELECT id, row_number() OVER (PARTITION BY edition_id ORDER BY asked_at, id) AS n FROM letters) r
WHERE r.id = l.id;
DELETE FROM letters WHERE slot > 5;

ALTER TABLE letters
  ALTER COLUMN slot SET NOT NULL,
  ALTER COLUMN answer SET DEFAULT '',
  ALTER COLUMN provider SET DEFAULT '',
  ALTER COLUMN model SET DEFAULT '',
  ADD CONSTRAINT letters_slot_range CHECK (slot BETWEEN 1 AND 5),
  ADD CONSTRAINT letters_slot_unique UNIQUE (edition_id, slot);
