PRAGMA foreign_keys = 0;

DROP TABLE IF EXISTS new_book_to_creator;

CREATE TABLE new_book_to_creator (
  uuid TEXT PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  book_uuid TEXT NOT NULL,
  creator_uuid TEXT NOT NULL,
  role TEXT,
  ebook_uuid TEXT,
  audiobook_uuid TEXT,
  readaloud_uuid TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (book_uuid) REFERENCES book (uuid),
  FOREIGN KEY (creator_uuid) REFERENCES creator (uuid),
  FOREIGN KEY (ebook_uuid) REFERENCES ebook (uuid),
  FOREIGN KEY (audiobook_uuid) REFERENCES audiobook (uuid),
  FOREIGN KEY (readaloud_uuid) REFERENCES readaloud (uuid),
  CHECK (
    (ebook_uuid IS NOT NULL) + (audiobook_uuid IS NOT NULL) + (readaloud_uuid IS NOT NULL) <= 1
  )
);

INSERT INTO
  new_book_to_creator (
    uuid,
    book_uuid,
    creator_uuid,
    role,
    created_at,
    updated_at
  )
SELECT
  uuid,
  book_uuid,
  creator_uuid,
  role,
  created_at,
  updated_at
FROM
  book_to_creator;

DROP TRIGGER IF EXISTS book_to_creator_update_trigger;

DROP TABLE book_to_creator;

ALTER TABLE new_book_to_creator
RENAME TO book_to_creator;

CREATE TRIGGER book_to_creator_update_trigger AFTER
UPDATE ON book_to_creator FOR EACH ROW BEGIN
UPDATE book_to_creator
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

PRAGMA foreign_keys = 1;
