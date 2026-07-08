import {
  type InferInsertModel,
  type InferSelectModel,
  type Simplify,
} from "drizzle-orm"
import { type SQLiteTable } from "drizzle-orm/sqlite-core"
import { type ColumnType } from "kysely"

export type Serializable<T> = T & { _serializable: true }

export type Kyselify<T extends SQLiteTable> = Simplify<{
  [Key in keyof T["_"]["columns"] & string]: ColumnType<
    // select
    InferSelectModel<T>[Key] extends Serializable<infer V>
      ? V
      : InferSelectModel<T>[Key],
    // insert
    Key extends keyof InferInsertModel<T, { override: true }>
      ? InferInsertModel<T, { override: true }>[Key] extends infer U
        ? U extends Serializable<infer V>
          ? V extends NonNullable<infer _V>
            ? string
            : string | null
          : U
        : never
      : never,
    // update
    Key extends keyof InferInsertModel<T, { override: true }>
      ? InferInsertModel<T, { override: true }>[Key] extends infer U
        ? U extends Serializable<infer V>
          ? V extends NonNullable<infer _V>
            ? string
            : string | null
          : U
        : never
      : never
  >
}>
