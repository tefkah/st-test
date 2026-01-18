import { type UseFormReturnType, useForm } from "@mantine/form"

import { type CreatorRelation, type SeriesRelation } from "@/database/books"
import { type UUID } from "@/uuid"

export interface BookMetadataFormValues {
  title: string
  language: string | null
  authors: string[]
  creators: CreatorRelation[]
  series: SeriesRelation[]
  publicationDate: Date | null
  rating: number | null
  description: string | null
  narrators: string[]
  tags: string[]
  statusUuid: UUID | undefined
  collections: UUID[] | undefined
}

export type BookMetadataForm = UseFormReturnType<BookMetadataFormValues>

export interface UseBookMetadataFormOptions {
  initialValues: BookMetadataFormValues
}

export function useBookMetadataForm({
  initialValues,
}: UseBookMetadataFormOptions) {
  return useForm<BookMetadataFormValues>({ initialValues })
}

export function createInitialFormValues(options: {
  title?: string
  language?: string | null | undefined
  authors?: string[]
  creators?: CreatorRelation[]
  series?: SeriesRelation[]
  publicationDate?: string | null | undefined
  rating?: number | null | undefined
  description?: string | null | undefined
  narrators?: string[]
  tags?: string[]
  statusUuid?: UUID
  collections?: UUID[]
}): BookMetadataFormValues {
  return {
    title: options.title ?? "",
    language: options.language ?? null,
    authors: options.authors ?? [],
    creators: options.creators ?? [],
    series: options.series ?? [],
    publicationDate: options.publicationDate
      ? new Date(options.publicationDate)
      : null,
    rating: options.rating ?? null,
    description: options.description ?? null,
    narrators: options.narrators ?? [],
    tags: options.tags ?? [],
    statusUuid: options.statusUuid,
    collections: options.collections,
  }
}
