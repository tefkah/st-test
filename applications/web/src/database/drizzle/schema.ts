import { sql } from "drizzle-orm"
import {
  check,
  customType,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  unique,
  uniqueIndex,
} from "drizzle-orm/sqlite-core"

import { type UUID } from "@/uuid"

const uuid = (name?: string) => text(name).$type<UUID>()

const uuidPk = (name?: string) =>
  uuid(name)
    .default(sql`uuid ()`)
    .notNull()
    .primaryKey()

const timestamps = {
  createdAt: text("created_at")
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),

  updatedAt: text("updated_at")
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
}

export const migration = sqliteTable("migration", {
  id: integer().primaryKey(),
  name: text().notNull(),
  hash: text().notNull(),
  ...timestamps,
})

export const book = sqliteTable(
  "book",
  {
    uuid: uuidPk(),
    title: text().notNull(),
    id: integer(),
    language: text().default(sql`NULL`),
    publicationDate: text("publication_date"),
    alignedByStorytellerVersion: text("aligned_by_storyteller_version"),
    alignedAt: text("aligned_at"),
    alignedWith: text("aligned_with"),
    description: text(),
    rating: real(),
    subtitle: text(),
    duration: real(),
    pageCount: integer("page_count"),
    assetDir: text("asset_dir").default("").notNull(),
    ...timestamps,
  },
  (table) => [uniqueIndex("idx_book_asset_dir").on(table.assetDir)],
)

export const userPermission = sqliteTable("user_permission", {
  uuid: uuidPk(),
  id: integer(),
  bookCreate: integer("book_create", { mode: "boolean" })
    .default(false)
    .notNull(),
  bookRead: integer("book_read", { mode: "boolean" }).default(false).notNull(),
  bookProcess: integer("book_process", { mode: "boolean" })
    .default(false)
    .notNull(),
  bookDownload: integer("book_download", { mode: "boolean" })
    .default(false)
    .notNull(),
  bookList: integer("book_list", { mode: "boolean" }).default(false).notNull(),
  userCreate: integer("user_create", { mode: "boolean" })
    .default(false)
    .notNull(),
  userList: integer("user_list", { mode: "boolean" }).default(false).notNull(),
  userRead: integer("user_read", { mode: "boolean" }).default(false).notNull(),
  userDelete: integer("user_delete", { mode: "boolean" })
    .default(false)
    .notNull(),
  settingsUpdate: integer("settings_update", { mode: "boolean" })
    .default(false)
    .notNull(),
  bookDelete: integer("book_delete", { mode: "boolean" })
    .default(false)
    .notNull(),
  bookUpdate: integer("book_update", { mode: "boolean" })
    .default(false)
    .notNull(),
  inviteList: integer("invite_list", { mode: "boolean" })
    .default(false)
    .notNull(),
  inviteDelete: integer("invite_delete", { mode: "boolean" })
    .default(false)
    .notNull(),
  userUpdate: integer("user_update", { mode: "boolean" })
    .default(false)
    .notNull(),
  collectionCreate: integer("collection_create", { mode: "boolean" })
    .default(false)
    .notNull(),
  userPasswordReset: integer("user_password_reset", { mode: "boolean" })
    .default(false)
    .notNull(),
  ...timestamps,
})

export const settings = sqliteTable(
  "settings",
  {
    uuid: uuidPk(),
    id: integer(),
    name: text().notNull(),
    value: text().notNull(),
    ...timestamps,
  },
  (table) => [uniqueIndex("idx_settings_name").on(table.name)],
)

export const tokenRevokation = sqliteTable("token_revokation", {
  token: text().primaryKey(),
  ...timestamps,
})

export const status = sqliteTable("status", {
  uuid: uuidPk(),
  name: text().notNull(),
  // should be integer({ mode: "boolean" }) but that requires rebuilding table
  isDefault: integer("is_default", { mode: "boolean" })
    .default(false)
    .notNull(),
  ...timestamps,
})

export const user = sqliteTable(
  "user",
  {
    id: uuidPk(),
    userPermissionUuid: text("user_permission_uuid")
      .notNull()
      .references(() => userPermission.uuid, { onDelete: "cascade" }),
    username: text(),
    email: text().notNull(),
    inviteKey: text("invite_key"),
    inviteAccepted: text("invite_accepted"),
    name: text(),
    hashedPassword: text("hashed_password"),
    emailVerified: text("email_verified"),
    ...timestamps,
  },
  (table) => [
    unique("user_email_unique").on(table.email),
    unique("user_invite_key_unique").on(table.inviteKey),
  ],
)

export const verificationToken = sqliteTable(
  "verification_token",
  {
    identifier: text().notNull(),
    token: text().notNull(),
    expires: text().notNull(),
    ...timestamps,
  },
  (table) => [unique("verification_token_token_unique").on(table.token)],
)

export const creator = sqliteTable(
  "creator",
  {
    uuid: uuidPk(),
    id: integer(),
    name: text().notNull(),
    fileAs: text("file_as").notNull(),
    ...timestamps,
  },
  (table) => [unique("creator_name_unique").on(table.name)],
)

export const tag = sqliteTable(
  "tag",
  {
    uuid: uuidPk(),
    name: text().notNull(),
    ...timestamps,
  },
  (table) => [unique("tag_name_unique").on(table.name)],
)

export const series = sqliteTable(
  "series",
  {
    uuid: uuidPk(),
    name: text().notNull(),
    description: text(),
    ...timestamps,
  },
  (table) => [unique("series_name_unique").on(table.name)],
)

export const changelog = sqliteTable(
  "changelog",
  {
    uuid: uuidPk(),
    tagName: text("tag_name").notNull(),
    version: text().notNull(),
    component: text().notNull(),
    description: text(),
    releasedAt: text("released_at").notNull(),
    createdAt: text("created_at")
      .default(sql`datetime ('now')`)
      .notNull(),
    updatedAt: text("updated_at")
      .default(sql`datetime ('now')`)
      .notNull(),
  },
  (table) => [
    index("idx_changelog_component_released_at").on(
      table.component,
      table.releasedAt,
    ),
    unique("changelog_tag_name_unique").on(table.tagName),
  ],
)

export const importRuleToCollection = sqliteTable(
  "import_rule_to_collection",
  {
    importRuleUuid: text("import_rule_uuid")
      .notNull()
      .references(() => importRule.uuid, { onDelete: "cascade" }),
    collectionUuid: text("collection_uuid")
      .notNull()
      .references(() => collection.uuid, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({
      columns: [table.importRuleUuid, table.collectionUuid],
      name: "import_rule_to_collection_pk",
    }),
  ],
)

export const collection = sqliteTable(
  "collection",
  {
    uuid: uuidPk(),
    name: text().notNull(),
    // should be integer({ mode: "boolean" }) but that requires rebuilding table
    public: integer("public", { mode: "boolean" }).default(false).notNull(),
    description: text(),
    createdAt: text("created_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: text("updated_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [unique("collection_name_unique").on(table.name)],
)

export const position = sqliteTable(
  "position",
  {
    uuid: uuidPk(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bookUuid: text("book_uuid")
      .notNull()
      .references(() => book.uuid, { onDelete: "cascade" }),
    locator: text().notNull(),
    timestamp: real().notNull(),
    createdAt: text("created_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: text("updated_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [index("idx_position_book").on(table.bookUuid)],
)

export const bookToStatus = sqliteTable(
  "book_to_status",
  {
    uuid: uuidPk(),
    bookUuid: text("book_uuid")
      .notNull()
      .references(() => book.uuid, { onDelete: "cascade" }),
    statusUuid: text("status_uuid")
      .notNull()
      .references(() => status.uuid, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: text("created_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: text("updated_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [
    index("idx_book_to_status_user").on(table.userId),
    index("idx_book_to_status_status").on(table.statusUuid),
    index("idx_book_to_status_book_user").on(table.bookUuid, table.userId),
  ],
)

export const account = sqliteTable(
  "account",
  {
    id: uuid()
      .default(sql`uuid ()`)
      .primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text().notNull(),
    provider: text().notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refreshToken: text("refresh_token"),
    accessToken: text("access_token"),
    expiresAt: integer("expires_at"),
    tokenType: text("token_type"),
    scope: text(),
    idToken: text("id_token"),
    sessionState: text("session_state"),
    createdAt: text("created_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: text("updated_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [index("idx_account_user").on(table.userId)],
)

export const session = sqliteTable(
  "session",
  {
    id: uuidPk(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    sessionToken: text("session_token").notNull(),
    expires: text().notNull(),
    createdAt: text("created_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: text("updated_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [
    index("idx_session_user").on(table.userId),
    unique("session_session_token_unique").on(table.sessionToken),
  ],
)

export const readaloud = sqliteTable(
  "readaloud",
  {
    uuid: uuidPk(),
    bookUuid: uuid("book_uuid")
      .notNull()
      .references(() => book.uuid, { onDelete: "cascade" }),
    filepath: text(),
    status: text().default("CREATED").notNull(),
    missing: integer({ mode: "boolean" }).default(false).notNull(),
    currentStage: text("current_stage"),
    stageProgress: integer("stage_progress").default(0).notNull(),
    queuePosition: integer("queue_position"),
    restartPending: integer("restart_pending"),
    manifest: customType({ dataType: () => "jsonb" })(),
    pageCount: integer("page_count"),
    isEpub2: integer("is_epub2", { mode: "boolean" }).default(false).notNull(),
    duration: real(),
    fileSize: integer("file_size"),
    fingerprint: text(),
    ...timestamps,
  },
  (table) => [index("idx_readaloud_book").on(table.bookUuid)],
)

export const ebook = sqliteTable(
  "ebook",
  {
    uuid: uuidPk(),
    bookUuid: uuid("book_uuid")
      .notNull()
      .references(() => book.uuid, { onDelete: "cascade" }),
    filepath: text().notNull(),
    missing: integer({ mode: "boolean" }).default(false).notNull(),
    manifest: customType({ dataType: () => "jsonb" })(),
    pageCount: integer("page_count"),
    isEpub2: integer("is_epub2", { mode: "boolean" }).default(false).notNull(),
    fileSize: integer("file_size"),
    fingerprint: text(),
    ...timestamps,
  },
  (table) => [index("idx_ebook_book").on(table.bookUuid)],
)

export const audiobook = sqliteTable(
  "audiobook",
  {
    uuid: uuidPk(),
    bookUuid: uuid("book_uuid")
      .notNull()
      .references(() => book.uuid, { onDelete: "cascade" }),
    filepath: text().notNull(),
    missing: integer({ mode: "boolean" }).default(false).notNull(),
    manifest: customType({ dataType: () => "jsonb" })(),
    duration: real(),
    fileSize: integer("file_size"),
    fingerprint: text(),
    ...timestamps,
  },
  (table) => [index("idx_audiobook_book").on(table.bookUuid)],
)

export const bookToCollection = sqliteTable(
  "book_to_collection",
  {
    uuid: uuidPk(),
    collectionUuid: uuid("collection_uuid")
      .notNull()
      .references(() => collection.uuid, { onDelete: "cascade" }),
    bookUuid: uuid("book_uuid")
      .notNull()
      .references(() => book.uuid, { onDelete: "cascade" }),
    ...timestamps,
  },
  (table) => [
    index("idx_book_to_collection_collection").on(table.collectionUuid),
    index("idx_book_to_collection_book").on(table.bookUuid),
  ],
)

export const bookToSeries = sqliteTable(
  "book_to_series",
  {
    uuid: uuidPk(),
    seriesUuid: uuid("series_uuid")
      .notNull()
      .references(() => series.uuid, { onDelete: "cascade" }),
    bookUuid: uuid("book_uuid")
      .notNull()
      .references(() => book.uuid, { onDelete: "cascade" }),
    position: real(),
    featured: integer({ mode: "boolean" }).default(true).notNull(),
    ...timestamps,
  },
  (table) => [
    index("idx_book_to_series_series").on(table.seriesUuid),
    index("idx_book_to_series_book").on(table.bookUuid),
  ],
)

export const bookToTag = sqliteTable(
  "book_to_tag",
  {
    uuid: uuidPk(),
    tagUuid: uuid("tag_uuid")
      .notNull()
      .references(() => tag.uuid, { onDelete: "cascade" }),
    bookUuid: uuid("book_uuid")
      .notNull()
      .references(() => book.uuid, { onDelete: "cascade" }),
    ...timestamps,
  },
  (table) => [
    index("idx_book_to_tag_tag").on(table.tagUuid),
    index("idx_book_to_tag_book").on(table.bookUuid),
  ],
)

export const collectionToUser = sqliteTable(
  "collection_to_user",
  {
    uuid: uuidPk(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    collectionUuid: uuid("collection_uuid")
      .notNull()
      .references(() => collection.uuid, { onDelete: "cascade" }),
    ...timestamps,
  },
  (table) => [
    index("idx_collection_to_user_user").on(table.userId),
    index("idx_collection_to_user_collection").on(table.collectionUuid),
  ],
)

export const deviceAuthorization = sqliteTable(
  "device_authorization",
  {
    id: uuidPk(),
    deviceCode: text("device_code").notNull(),
    userCode: text("user_code").notNull(),
    status: text().default("pending").notNull(),
    approvedByUserId: uuid("approved_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    intervalSeconds: integer("interval_seconds").default(5).notNull(),
    expiresAt: text("expires_at").notNull(),
    lastPolledAt: text("last_polled_at"),
    ...timestamps,
  },
  (table) => [
    index("device_authorization_expires_at_idx").on(table.expiresAt),
    unique("device_authorization_device_code_unique").on(table.deviceCode),
    unique("device_authorization_user_code_unique").on(table.userCode),
  ],
)

export const importRule = sqliteTable(
  "import_rule",
  {
    uuid: uuidPk(),
    kind: text().notNull(),
    path: text().notNull(),
    importMode: text("import_mode").default(sql`NULL`),
    source: text().default("user").notNull(),
    bookUuid: uuid("book_uuid")
      .default(sql`NULL`)
      .references(() => book.uuid, { onDelete: "set null" }),
    epub2ImportStrategy: text("epub2_import_strategy").default(sql`NULL`),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("idx_import_rule_path").on(table.path),
    index("idx_import_rule_book_uuid").on(table.bookUuid),
    check("import_rule_check_1", sql`kind IN ('watch', 'ignore')`),
  ],
)

export const userBookRating = sqliteTable(
  "user_book_rating",
  {
    uuid: uuidPk(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bookUuid: uuid("book_uuid")
      .notNull()
      .references(() => book.uuid, { onDelete: "cascade" }),
    rating: real(),
    review: text(),
    ...timestamps,
  },
  (table) => [index("idx_user_book_rating_book").on(table.bookUuid)],
)

export const userSettings = sqliteTable("user_settings", {
  uuid: uuidPk(),
  userId: uuid("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  name: text().notNull(),
  value: text(),
  ...timestamps,
})

export const externalSource = sqliteTable(
  "external_source",
  {
    uuid: uuidPk(),
    name: text().notNull(),
    kind: text(),
    logo: text(),
    color: text(),
    url: text(),
    ratingMin: real("rating_min"),
    ratingMax: real("rating_max"),
    ratingIcon: text("rating_icon"),
    ...timestamps,
  },
  (table) => [
    unique("external_source_name_unique").on(table.name),
    unique("external_source_kind_unique").on(table.kind),
  ],
)

export const identifierType = sqliteTable(
  "identifier_type",
  {
    uuid: uuidPk(),
    name: text().notNull(),
    kind: text(),
    urlTemplate: text("url_template"),
    externalSourceUuid: uuid("external_source_uuid").references(
      () => externalSource.uuid,
      { onDelete: "set null" },
    ),
    ...timestamps,
  },
  (table) => [
    unique("identifier_type_name_unique").on(table.name),
    unique("identifier_type_kind_unique").on(table.kind),
  ],
)

export const identifier = sqliteTable("identifier", {
  uuid: uuidPk(),
  bookUuid: uuid("book_uuid")
    .notNull()
    .references(() => book.uuid, { onDelete: "cascade" }),
  identifierTypeUuid: uuid("identifier_type_uuid")
    .notNull()
    .references(() => identifierType.uuid, { onDelete: "cascade" }),
  value: text().notNull(),
  ebookUuid: uuid("ebook_uuid").references(() => ebook.uuid, {
    onDelete: "cascade",
  }),
  audiobookUuid: uuid("audiobook_uuid").references(() => audiobook.uuid, {
    onDelete: "cascade",
  }),
  readaloudUuid: uuid("readaloud_uuid").references(() => readaloud.uuid, {
    onDelete: "cascade",
  }),
  ...timestamps,
})

export const externalData = sqliteTable("external_data", {
  uuid: uuidPk(),

  identifierUuid: text("identifier_uuid")
    .notNull()
    .references(() => identifier.uuid, { onDelete: "cascade" }),
  externalSourceUuid: uuid("external_source_uuid")
    .notNull()
    .references(() => externalSource.uuid, { onDelete: "cascade" }),
  rating: real().notNull(),
  fetchedAt: text("fetched_at")
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  ...timestamps,
})

export const bookToCreator = sqliteTable(
  "book_to_creator",
  {
    uuid: uuidPk(),
    bookUuid: uuid("book_uuid")
      .notNull()
      .references(() => book.uuid, { onDelete: "cascade" }),
    creatorUuid: uuid("creator_uuid")
      .notNull()
      .references(() => creator.uuid, { onDelete: "cascade" }),
    role: text(),
    ...timestamps,
  },
  (table) => [
    index("idx_book_to_creator_creator").on(table.creatorUuid),
    index("idx_book_to_creator_book_role").on(table.bookUuid, table.role),
  ],
)
