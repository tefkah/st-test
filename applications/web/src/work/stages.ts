import { type Stage } from "@/database/books"

export const STAGE_ORDER: Record<Stage, number> = {
  SPLIT_TRACKS: 0,
  TRANSCRIBE_CHAPTERS: 1,
  SYNC_CHAPTERS: 2,
}
