CREATE TABLE "migration" (
  id integer PRIMARY KEY NOT NULL,
  name text NOT NULL,
  hash TEXT NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER migration_update_trigger AFTER
UPDATE ON migration FOR EACH ROW BEGIN
UPDATE migration
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  id = OLD.id;

END;

CREATE TABLE "book" (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  title text NOT NULL,
  /* Maintain the old integer ids to avoid breaking changes */
  id integer,
  language TEXT DEFAULT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  publication_date text,
  aligned_by_storyteller_version text,
  aligned_at text,
  aligned_with text,
  description text,
  rating real,
  subtitle text,
  "duration" real,
  "page_count" integer,
  asset_dir text NOT NULL DEFAULT ''
);

CREATE TRIGGER book_update_trigger AFTER
UPDATE ON book FOR EACH ROW BEGIN
UPDATE book
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TABLE "user_permission" (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  id integer,
  book_create boolean NOT NULL DEFAULT 0,
  book_read boolean NOT NULL DEFAULT 0,
  book_process boolean NOT NULL DEFAULT 0,
  book_download boolean NOT NULL DEFAULT 0,
  book_list boolean NOT NULL DEFAULT 0,
  user_create boolean NOT NULL DEFAULT 0,
  user_list boolean NOT NULL DEFAULT 0,
  user_read boolean NOT NULL DEFAULT 0,
  user_delete boolean NOT NULL DEFAULT 0,
  settings_update boolean NOT NULL DEFAULT 0,
  book_delete boolean NOT NULL DEFAULT 0,
  book_update boolean NOT NULL DEFAULT 0,
  invite_list boolean NOT NULL DEFAULT 0,
  invite_delete boolean NOT NULL DEFAULT 0,
  user_update boolean NOT NULL DEFAULT 0,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  collection_create boolean NOT NULL DEFAULT 0,
  user_password_reset boolean NOT NULL DEFAULT 0
);

CREATE TRIGGER user_permission_update_trigger AFTER
UPDATE ON user_permission FOR EACH ROW BEGIN
UPDATE user_permission
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TABLE "settings" (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  id integer,
  name text NOT NULL,
  value text NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER settings_update_trigger AFTER
UPDATE ON settings FOR EACH ROW BEGIN
UPDATE settings
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TABLE "token_revokation" (
  token text PRIMARY KEY NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER token_revokation_update_trigger AFTER
UPDATE ON token_revokation FOR EACH ROW BEGIN
UPDATE token_revokation
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  token = OLD.token;

END;

CREATE TABLE status (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  name text NOT NULL,
  is_default boolean NOT NULL DEFAULT 0,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER status_update_trigger AFTER
UPDATE ON status FOR EACH ROW BEGIN
UPDATE status
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TABLE "user" (
  id text PRIMARY KEY DEFAULT (uuid ()),
  user_permission_uuid text NOT NULL,
  username text,
  email text NOT NULL UNIQUE,
  invite_key text UNIQUE,
  invite_accepted text,
  name text,
  hashed_password text,
  email_verified text,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_permission_uuid) REFERENCES user_permission (uuid) ON DELETE CASCADE
);

CREATE TRIGGER user_update_trigger AFTER
UPDATE ON USER FOR EACH ROW BEGIN
UPDATE USER
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  id = OLD.id;

END;

CREATE TABLE verification_token (
  identifier text NOT NULL,
  token text NOT NULL UNIQUE,
  expires text NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER verification_token_update_trigger AFTER
UPDATE ON verification_token FOR EACH ROW BEGIN
UPDATE verification_token
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  token = OLD.token;

END;

CREATE TABLE creator (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  id integer,
  name text NOT NULL UNIQUE,
  file_as text NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER creator_update_trigger AFTER
UPDATE ON "creator" FOR EACH ROW BEGIN
UPDATE "creator"
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TABLE tag (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  name text NOT NULL UNIQUE,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER tag_update_trigger AFTER
UPDATE ON "tag" FOR EACH ROW BEGIN
UPDATE "tag"
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TABLE series (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  name text NOT NULL UNIQUE,
  description text,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER series_update_trigger AFTER
UPDATE ON "series" FOR EACH ROW BEGIN
UPDATE "series"
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TABLE changelog (
  uuid text PRIMARY KEY DEFAULT (uuid ()),
  tag_name text NOT NULL UNIQUE,
  version text NOT NULL,
  component text NOT NULL,
  description text,
  released_at text NOT NULL,
  created_at text NOT NULL DEFAULT (datetime ('now')),
  updated_at text NOT NULL DEFAULT (datetime ('now'))
);

CREATE INDEX idx_changelog_component_released_at ON changelog (component, released_at DESC);

CREATE UNIQUE INDEX idx_settings_name ON settings (name);

CREATE TABLE "collection" (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  name text NOT NULL UNIQUE,
  public boolean NOT NULL DEFAULT 0,
  description text,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER collection_update_trigger AFTER
UPDATE ON "collection" FOR EACH ROW BEGIN
UPDATE "collection"
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE UNIQUE INDEX idx_book_asset_dir ON book (asset_dir);

CREATE TABLE position(
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  user_id text NOT NULL,
  book_uuid text NOT NULL,
  locator text NOT NULL,
  timestamp real NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (book_uuid) REFERENCES book (uuid) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES USER (id) ON DELETE CASCADE,
  UNIQUE (user_id, book_uuid)
);

CREATE TRIGGER position_update_trigger AFTER
UPDATE ON position FOR EACH ROW BEGIN
UPDATE position
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TABLE book_to_status (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  book_uuid text NOT NULL,
  status_uuid text NOT NULL,
  user_id text NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (book_uuid) REFERENCES book (uuid) ON DELETE CASCADE,
  FOREIGN KEY (status_uuid) REFERENCES status (uuid) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES USER (id) ON DELETE CASCADE
);

CREATE TRIGGER book_to_status_update_trigger AFTER
UPDATE ON book_to_status FOR EACH ROW BEGIN
UPDATE book_to_status
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE INDEX idx_book_to_status_book_user ON book_to_status (book_uuid, user_id);

CREATE TABLE account (
  id text PRIMARY KEY DEFAULT (uuid ()),
  user_id text NOT NULL,
  type TEXT NOT NULL,
  provider text NOT NULL,
  provider_account_id text NOT NULL,
  refresh_token text,
  access_token text,
  expires_at integer,
  token_type text,
  scope text,
  id_token text,
  session_state text,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES USER (id) ON DELETE CASCADE
);

CREATE TRIGGER account_update_trigger AFTER
UPDATE ON account FOR EACH ROW BEGIN
UPDATE account
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  id = OLD.id;

END;

CREATE TABLE session (
  id text PRIMARY KEY DEFAULT (uuid ()),
  user_id text NOT NULL,
  session_token text NOT NULL UNIQUE,
  expires text NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES USER (id) ON DELETE CASCADE
);

CREATE TRIGGER session_update_trigger AFTER
UPDATE ON session FOR EACH ROW BEGIN
UPDATE session
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  id = OLD.id;

END;

CREATE TABLE "readaloud" (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  book_uuid text NOT NULL REFERENCES book (uuid) ON DELETE CASCADE,
  filepath text,
  status text NOT NULL DEFAULT 'CREATED',
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  missing integer NOT NULL DEFAULT 0,
  current_stage text,
  stage_progress integer NOT NULL DEFAULT 0,
  queue_position integer,
  restart_pending integer,
  "manifest" jsonb,
  "page_count" integer,
  is_epub2 boolean NOT NULL DEFAULT FALSE,
  "duration" real,
  "file_size" integer,
  "fingerprint" text
);

CREATE TRIGGER aligned_book_update_trigger AFTER
UPDATE ON "readaloud" FOR EACH ROW BEGIN
UPDATE "readaloud"
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE INDEX idx_readaloud_book ON readaloud (book_uuid);

CREATE TABLE ebook (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  book_uuid text NOT NULL REFERENCES book (uuid) ON DELETE CASCADE,
  filepath text NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  missing integer NOT NULL DEFAULT 0,
  "manifest" jsonb,
  "page_count" integer,
  is_epub2 boolean NOT NULL DEFAULT FALSE,
  "file_size" integer,
  "fingerprint" text
);

CREATE TRIGGER ebook_update_trigger AFTER
UPDATE ON ebook FOR EACH ROW BEGIN
UPDATE ebook
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE INDEX idx_ebook_book ON ebook (book_uuid);

CREATE TABLE audiobook (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  book_uuid text NOT NULL REFERENCES book (uuid) ON DELETE CASCADE,
  filepath text NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  missing integer NOT NULL DEFAULT 0,
  "manifest" jsonb,
  "duration" real,
  "file_size" integer,
  "fingerprint" text
);

CREATE TRIGGER audiobook_update_trigger AFTER
UPDATE ON audiobook FOR EACH ROW BEGIN
UPDATE audiobook
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE INDEX idx_audiobook_book ON audiobook (book_uuid);

CREATE TABLE book_to_collection (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  collection_uuid text NOT NULL,
  book_uuid text NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (book_uuid) REFERENCES book (uuid) ON DELETE CASCADE,
  FOREIGN KEY (collection_uuid) REFERENCES collection (uuid) ON DELETE CASCADE
);

CREATE INDEX idx_book_to_collection_book ON book_to_collection (book_uuid);

CREATE TABLE book_to_series (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  series_uuid text NOT NULL,
  book_uuid text NOT NULL,
  position real,
  featured boolean NOT NULL DEFAULT 1,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (series_uuid) REFERENCES "series" (uuid) ON DELETE CASCADE,
  FOREIGN KEY (book_uuid) REFERENCES book (uuid) ON DELETE CASCADE
);

CREATE INDEX idx_book_to_series_book ON book_to_series (book_uuid);

CREATE TABLE book_to_tag (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  tag_uuid text NOT NULL,
  book_uuid text NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (book_uuid) REFERENCES book (uuid) ON DELETE CASCADE,
  FOREIGN KEY (tag_uuid) REFERENCES "tag" (uuid) ON DELETE CASCADE
);

CREATE INDEX idx_book_to_tag_book ON book_to_tag (book_uuid);

CREATE TABLE collection_to_user (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  user_id text NOT NULL,
  collection_uuid text NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (collection_uuid) REFERENCES "collection" (uuid) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES USER (id) ON DELETE CASCADE
);

CREATE INDEX idx_collection_to_user_collection ON collection_to_user (collection_uuid);

CREATE TABLE device_authorization (
  id text PRIMARY KEY DEFAULT (uuid ()),
  device_code text NOT NULL UNIQUE,
  user_code text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending',
  approved_by_user_id text,
  interval_seconds integer NOT NULL DEFAULT 5,
  expires_at text NOT NULL,
  last_polled_at text,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (approved_by_user_id) REFERENCES USER (id) ON DELETE SET NULL
);

CREATE TRIGGER device_authorization_update_trigger AFTER
UPDATE ON device_authorization FOR EACH ROW BEGIN
UPDATE device_authorization
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  id = OLD.id;

END;

CREATE INDEX device_authorization_expires_at_idx ON device_authorization (expires_at);

CREATE TABLE import_rule (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  kind text NOT NULL CHECK (kind IN ('watch', 'ignore')),
  path text NOT NULL,
  import_mode text DEFAULT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  source text NOT NULL DEFAULT 'user' CHECK (
    source IN (
      'user',
      'import-relocate',
      'import-backup',
      'prevent-reimport'
    )
  ),
  book_uuid text DEFAULT NULL REFERENCES book (uuid) ON DELETE SET NULL,
  epub2_import_strategy text DEFAULT NULL
);

CREATE TRIGGER import_rule_update_trigger AFTER
UPDATE ON "import_rule" FOR EACH ROW BEGIN
UPDATE "import_rule"
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE INDEX idx_import_rule_book_uuid ON import_rule (book_uuid);

CREATE TABLE user_book_rating (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  user_id text NOT NULL,
  book_uuid text NOT NULL,
  rating real,
  review text,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES USER (id) ON DELETE CASCADE,
  FOREIGN KEY (book_uuid) REFERENCES book (uuid) ON DELETE CASCADE,
  UNIQUE (user_id, book_uuid),
  CHECK (
    rating IS NOT NULL
    OR review IS NOT NULL
  )
);

CREATE TRIGGER user_book_rating_update_trigger AFTER
UPDATE ON user_book_rating FOR EACH ROW BEGIN
UPDATE user_book_rating
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TABLE user_settings (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  user_id text NOT NULL,
  name text NOT NULL,
  value text,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES USER (id) ON DELETE CASCADE,
  UNIQUE (user_id, name)
);

CREATE TRIGGER user_settings_update_trigger AFTER
UPDATE ON user_settings FOR EACH ROW BEGIN
UPDATE user_settings
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TRIGGER book_to_collection_update_trigger AFTER
UPDATE ON book_to_collection FOR EACH ROW BEGIN
UPDATE book_to_collection
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TRIGGER book_to_series_update_trigger AFTER
UPDATE ON book_to_series FOR EACH ROW BEGIN
UPDATE book_to_series
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TRIGGER book_to_tag_update_trigger AFTER
UPDATE ON book_to_tag FOR EACH ROW BEGIN
UPDATE book_to_tag
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TRIGGER collection_to_user_update_trigger AFTER
UPDATE ON collection_to_user FOR EACH ROW BEGIN
UPDATE collection_to_user
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TRIGGER changelog_update_trigger AFTER
UPDATE ON changelog FOR EACH ROW BEGIN
UPDATE changelog
SET
  updated_at = datetime ('now')
WHERE
  uuid = OLD.uuid;

END;

CREATE INDEX idx_position_book ON position(book_uuid);

CREATE INDEX idx_account_user ON account (user_id);

CREATE INDEX idx_session_user ON session (user_id);

CREATE INDEX idx_collection_to_user_user ON collection_to_user (user_id);

CREATE INDEX idx_book_to_series_series ON book_to_series (series_uuid);

CREATE INDEX idx_book_to_tag_tag ON book_to_tag (tag_uuid);

CREATE INDEX idx_book_to_collection_collection ON book_to_collection (collection_uuid);

CREATE INDEX idx_book_to_status_status ON book_to_status (status_uuid);

CREATE INDEX idx_book_to_status_user ON book_to_status (user_id);

CREATE INDEX idx_user_book_rating_book ON user_book_rating (book_uuid);

CREATE TABLE external_source (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  name text NOT NULL UNIQUE,
  kind text UNIQUE,
  logo text,
  color text,
  url text,
  rating_min real,
  rating_max real,
  rating_icon text,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER external_source_update_trigger AFTER
UPDATE ON external_source FOR EACH ROW BEGIN
UPDATE external_source
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TABLE identifier_type (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  name text NOT NULL UNIQUE,
  kind text UNIQUE,
  url_template text,
  external_source_uuid text,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (external_source_uuid) REFERENCES external_source (uuid) ON DELETE SET NULL
);

CREATE TRIGGER identifier_type_update_trigger AFTER
UPDATE ON identifier_type FOR EACH ROW BEGIN
UPDATE identifier_type
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TABLE identifier (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  book_uuid text NOT NULL,
  identifier_type_uuid text NOT NULL,
  value text NOT NULL,
  ebook_uuid text,
  audiobook_uuid text,
  readaloud_uuid text,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (book_uuid) REFERENCES book (uuid) ON DELETE CASCADE,
  FOREIGN KEY (identifier_type_uuid) REFERENCES identifier_type (uuid) ON DELETE CASCADE,
  FOREIGN KEY (ebook_uuid) REFERENCES ebook (uuid) ON DELETE CASCADE,
  FOREIGN KEY (audiobook_uuid) REFERENCES audiobook (uuid) ON DELETE CASCADE,
  FOREIGN KEY (readaloud_uuid) REFERENCES readaloud (uuid) ON DELETE CASCADE,
  CHECK (
    (ebook_uuid IS NOT NULL) + (audiobook_uuid IS NOT NULL) + (readaloud_uuid IS NOT NULL) <= 1
  )
);

CREATE TRIGGER identifier_update_trigger AFTER
UPDATE ON identifier FOR EACH ROW BEGIN
UPDATE identifier
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE TABLE external_data (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  identifier_uuid text NOT NULL,
  external_source_uuid text NOT NULL,
  rating real NOT NULL,
  fetched_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (identifier_uuid) REFERENCES identifier (uuid) ON DELETE CASCADE,
  FOREIGN KEY (external_source_uuid) REFERENCES external_source (uuid) ON DELETE CASCADE,
  UNIQUE (identifier_uuid, external_source_uuid)
);

CREATE TRIGGER external_data_update_trigger AFTER
UPDATE ON external_data FOR EACH ROW BEGIN
UPDATE external_data
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE UNIQUE INDEX idx_import_rule_path ON import_rule (path);

CREATE TABLE book_to_creator (
  uuid text PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  book_uuid text NOT NULL,
  creator_uuid text NOT NULL,
  role TEXT,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- cascade! for real!
  FOREIGN KEY (book_uuid) REFERENCES book (uuid) ON DELETE CASCADE,
  -- this is more rare, but still possible
  FOREIGN KEY (creator_uuid) REFERENCES "creator" (uuid) ON DELETE CASCADE
);

CREATE TRIGGER book_to_creator_update_trigger AFTER
UPDATE ON book_to_creator FOR EACH ROW BEGIN
UPDATE book_to_creator
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;

CREATE INDEX idx_book_to_creator_book_role ON book_to_creator (book_uuid, ROLE);

CREATE INDEX idx_book_to_creator_creator ON book_to_creator (creator_uuid);

CREATE TABLE import_rule_to_collection (
  import_rule_uuid text NOT NULL REFERENCES import_rule (uuid) ON DELETE CASCADE, -- this was referencing _temp_import_rule instead
  collection_uuid text NOT NULL REFERENCES collection (uuid) ON DELETE CASCADE,
  PRIMARY KEY (import_rule_uuid, collection_uuid)
);

CREATE TABLE "kysely_migration" (
  "name" varchar(255) NOT NULL PRIMARY KEY,
  "timestamp" varchar(255) NOT NULL
);

CREATE TABLE "kysely_migration_lock" (
  "id" varchar(255) NOT NULL PRIMARY KEY,
  "is_locked" integer DEFAULT 0 NOT NULL
);
