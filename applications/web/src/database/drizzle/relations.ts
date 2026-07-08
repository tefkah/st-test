import { defineRelations } from "drizzle-orm"

import * as schema from "./schema"

export const relations = defineRelations(schema, (r) => ({
  user: {
    userPermission: r.one.userPermission({
      from: r.user.userPermissionUuid,
      to: r.userPermission.uuid,
    }),
    booksViaPosition: r.many.book({
      from: r.user.id.through(r.position.userId),
      to: r.book.uuid.through(r.position.bookUuid),
      alias: "user_id_book_uuid_via_position",
    }),
    bookToStatuses: r.many.bookToStatus(),
    accounts: r.many.account(),
    sessions: r.many.session(),
    collections: r.many.collection({
      from: r.user.id.through(r.collectionToUser.userId),
      to: r.collection.uuid.through(r.collectionToUser.collectionUuid),
    }),
    deviceAuthorizations: r.many.deviceAuthorization(),
    booksViaUserBookRating: r.many.book({
      alias: "book_uuid_user_id_via_userBookRating",
    }),
    userSettings: r.many.userSettings(),
  },
  userPermission: {
    users: r.many.user(),
  },
  collection: {
    importRules: r.many.importRule({
      from: r.collection.uuid.through(r.importRuleToCollection.collectionUuid),
      to: r.importRule.uuid.through(r.importRuleToCollection.importRuleUuid),
    }),
    books: r.many.book({
      from: r.collection.uuid.through(r.bookToCollection.collectionUuid),
      to: r.book.uuid.through(r.bookToCollection.bookUuid),
    }),
    users: r.many.user(),
  },
  book: {
    usersViaPosition: r.many.user({
      alias: "user_id_book_uuid_via_position",
    }),
    bookToStatuses: r.many.bookToStatus(),
    readalouds: r.many.readaloud(),
    ebooks: r.many.ebook(),
    audiobooks: r.many.audiobook(),
    collections: r.many.collection(),
    series: r.many.series({
      from: r.book.uuid.through(r.bookToSeries.bookUuid),
      to: r.series.uuid.through(r.bookToSeries.seriesUuid),
    }),
    tags: r.many.tag(),
    importRules: r.many.importRule(),
    usersViaUserBookRating: r.many.user({
      from: r.book.uuid.through(r.userBookRating.bookUuid),
      to: r.user.id.through(r.userBookRating.userId),
      alias: "book_uuid_user_id_via_userBookRating",
    }),
    identifiers: r.many.identifier(),
    creators: r.many.creator(),
  },
  bookToStatus: {
    user: r.one.user({
      from: r.bookToStatus.userId,
      to: r.user.id,
    }),
    status: r.one.status({
      from: r.bookToStatus.statusUuid,
      to: r.status.uuid,
    }),
    book: r.one.book({
      from: r.bookToStatus.bookUuid,
      to: r.book.uuid,
    }),
  },
  status: {
    bookToStatuses: r.many.bookToStatus(),
  },
  account: {
    user: r.one.user({
      from: r.account.userId,
      to: r.user.id,
    }),
  },
  session: {
    user: r.one.user({
      from: r.session.userId,
      to: r.user.id,
    }),
  },
  readaloud: {
    book: r.one.book({
      from: r.readaloud.bookUuid,
      to: r.book.uuid,
    }),
    identifiers: r.many.identifier(),
  },
  ebook: {
    book: r.one.book({
      from: r.ebook.bookUuid,
      to: r.book.uuid,
    }),
    identifiers: r.many.identifier(),
  },
  audiobook: {
    book: r.one.book({
      from: r.audiobook.bookUuid,
      to: r.book.uuid,
    }),
    identifiers: r.many.identifier(),
  },
  series: {
    books: r.many.book(),
  },
  tag: {
    books: r.many.book({
      from: r.tag.uuid.through(r.bookToTag.tagUuid),
      to: r.book.uuid.through(r.bookToTag.bookUuid),
    }),
  },
  deviceAuthorization: {
    user: r.one.user({
      from: r.deviceAuthorization.approvedByUserId,
      to: r.user.id,
    }),
  },
  importRule: {
    book: r.one.book({
      from: r.importRule.bookUuid,
      to: r.book.uuid,
    }),
    collections: r.many.collection(),
  },
  userSettings: {
    user: r.one.user({
      from: r.userSettings.userId,
      to: r.user.id,
    }),
  },
  identifierType: {
    externalSource: r.one.externalSource({
      from: r.identifierType.externalSourceUuid,
      to: r.externalSource.uuid,
    }),
    identifiers: r.many.identifier(),
  },
  externalSource: {
    identifierTypes: r.many.identifierType(),
    identifiers: r.many.identifier({
      from: r.externalSource.uuid.through(r.externalData.externalSourceUuid),
      to: r.identifier.uuid.through(r.externalData.identifierUuid),
    }),
  },
  identifier: {
    readaloud: r.one.readaloud({
      from: r.identifier.readaloudUuid,
      to: r.readaloud.uuid,
    }),
    audiobook: r.one.audiobook({
      from: r.identifier.audiobookUuid,
      to: r.audiobook.uuid,
    }),
    ebook: r.one.ebook({
      from: r.identifier.ebookUuid,
      to: r.ebook.uuid,
    }),
    identifierType: r.one.identifierType({
      from: r.identifier.identifierTypeUuid,
      to: r.identifierType.uuid,
    }),
    book: r.one.book({
      from: r.identifier.bookUuid,
      to: r.book.uuid,
    }),
    externalSources: r.many.externalSource(),
  },
  creator: {
    books: r.many.book({
      from: r.creator.uuid.through(r.bookToCreator.creatorUuid),
      to: r.book.uuid.through(r.bookToCreator.bookUuid),
    }),
  },
}))
