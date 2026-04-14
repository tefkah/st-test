import { isAnyOf } from "@reduxjs/toolkit"
import { AppState } from "react-native"

import { getBook } from "@/database/books"
import {
  acceptServerPosition,
  getAllDownloadedPositions,
  getDirtyDownloadedPositions,
  getDownloadedPositionForBook,
  setPositionClean,
} from "@/database/positions"
import { getDirtyStatuses, setBookStatusClean } from "@/database/statuses"
import { logger } from "@/logger"
import { areLocatorsEqual } from "@/modules/readium"
import { appForegrounded, mainRefreshed } from "@/store/actions"
import { type AppDispatch } from "@/store/appState"
import { localApi } from "@/store/localApi"
import { getCurrentlyPlayingBookUuid } from "@/store/selectors/bookshelfSelectors"
import { serverApi } from "@/store/serverApi"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"
import { type UUID } from "@/uuid"

import { startAppListening } from "./listenerMiddleware"

const BACKGROUND_SYNC_INTERVAL = 30_000
const ACTIVE_BOOK_SYNC_INTERVAL = 5_000

type DownloadedPosition = NonNullable<
  Awaited<ReturnType<typeof getDownloadedPositionForBook>>
>

function isConflictError(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    "status" in e &&
    e.status === 409
  )
}

async function pushPosition(
  dispatch: AppDispatch,
  position: DownloadedPosition,
): Promise<"pushed" | "conflict" | "error"> {
  try {
    await dispatch(
      serverApi.endpoints.updatePosition.initiate(
        {
          bookUuid: position.bookUuid,
          serverUuid: position.serverUuid!,
          timestamp: position.timestamp,
          locator: position.locator,
        },
        { track: false },
      ),
    ).unwrap()

    await setPositionClean(position.bookUuid)
    return "pushed"
  } catch (e) {
    if (isConflictError(e)) return "conflict"

    logger.debug("Failed to push position for", position.bookUuid)
    return "error"
  }
}

async function fetchServerPosition(
  dispatch: AppDispatch,
  bookUuid: UUID,
  serverUuid: UUID,
) {
  return await dispatch(
    serverApi.endpoints.getPosition.initiate(
      { bookUuid, serverUuid },
      { forceRefetch: true, subscribe: false },
    ),
  ).unwrap()
}

async function resolveConflictFromServer(
  dispatch: AppDispatch,
  bookUuid: UUID,
  serverUuid: UUID,
) {
  try {
    const serverPos = await fetchServerPosition(dispatch, bookUuid, serverUuid)

    await acceptServerPosition(
      bookUuid,
      JSON.stringify(serverPos.locator),
      serverPos.timestamp,
    )
  } catch {
    logger.debug("Failed to resolve conflict for", bookUuid)
  }
}

async function syncDirtyPositions(
  dispatch: AppDispatch,
  excludeBookUuid?: UUID,
) {
  const positions = await getDirtyDownloadedPositions()

  for (const position of positions) {
    if (position.bookUuid === excludeBookUuid) continue

    const result = await pushPosition(dispatch, position)

    if (result === "conflict") {
      await resolveConflictFromServer(
        dispatch,
        position.bookUuid,
        position.serverUuid!,
      )
    }
  }
}

async function pullRemotePositions(
  dispatch: AppDispatch,
  excludeBookUuid?: UUID,
) {
  const positions = await getAllDownloadedPositions()

  for (const position of positions) {
    if (position.bookUuid === excludeBookUuid) continue
    if (position.dirty === "true") continue

    try {
      const serverPos = await fetchServerPosition(
        dispatch,
        position.bookUuid,
        position.serverUuid!,
      )

      if (serverPos.timestamp > position.timestamp) {
        await acceptServerPosition(
          position.bookUuid,
          JSON.stringify(serverPos.locator),
          serverPos.timestamp,
        )
      }
    } catch {
      logger.debug("Failed to fetch remote position for", position.bookUuid)
    }
  }
}

async function syncStatuses(dispatch: AppDispatch) {
  const statuses = await getDirtyStatuses()

  for (const status of statuses) {
    const book = await getBook(status.bookUuid)
    if (!book?.serverUuid) continue

    try {
      const serverStatuses = await dispatch(
        serverApi.endpoints.listStatuses.initiate(
          { serverUuid: book.serverUuid },
          { forceRefetch: false, subscribe: false },
        ),
      ).unwrap()

      const serverStatus = serverStatuses.find((s) => status.name === s.name)
      if (!serverStatus) continue

      await dispatch(
        serverApi.endpoints.updateStatus.initiate(
          {
            bookUuid: book.uuid,
            serverUuid: book.serverUuid,
            statusUuid: serverStatus.uuid,
          },
          { track: false },
        ),
      ).unwrap()

      await setBookStatusClean(book.uuid)
    } catch {
      logger.debug("Failed to sync status for", book.uuid)
    }
  }
}

async function syncActiveBook(
  dispatch: AppDispatch,
  bookUuid: UUID,
  dialogAlreadyShowing: boolean,
) {
  const position = await getDownloadedPositionForBook(bookUuid)
  if (!position?.serverUuid) return

  let hadConflict = false

  if (position.dirty === "true") {
    const result = await pushPosition(dispatch, position)

    if (result === "pushed") return

    hadConflict = result === "conflict"
  }

  if (dialogAlreadyShowing) return

  try {
    const serverPos = await fetchServerPosition(
      dispatch,
      position.bookUuid,
      position.serverUuid!,
    )

    const isDifferent = !areLocatorsEqual(position.locator, serverPos.locator)
    const serverIsNewer = serverPos.timestamp > position.timestamp
    const shouldPromptUser = isDifferent && (hadConflict || serverIsNewer)

    if (shouldPromptUser) {
      dispatch(
        bookshelfSlice.actions.newerServerPositionDetected({
          bookUuid: position.bookUuid,
          locator: serverPos.locator,
          timestamp: serverPos.timestamp,
          progression: serverPos.locator.locations?.totalProgression ?? 0,
        }),
      )
    } else if (hadConflict) {
      // positions match; clear the dirty flag so we stop retrying
      await setPositionClean(position.bookUuid)
    }
  } catch {
    logger.debug("Failed to check server position for active book")
  }
}

export async function syncPositions(dispatch: AppDispatch) {
  await syncDirtyPositions(dispatch)
  await syncStatuses(dispatch)
}

// active book loop 
startAppListening({
  predicate: () => true,
  effect: async (_, listenerApi) => {
    listenerApi.unsubscribe()

    const { result } = listenerApi.fork(async (forkApi) => {
      // eslint-disable-next-line no-constant-condition
      while (true) {
        if (AppState.currentState === "active") {
          const currentBookUuid = getCurrentlyPlayingBookUuid(
            listenerApi.getState(),
          )

          if (currentBookUuid) {
            const dialogAlreadyShowing =
              listenerApi.getState().bookshelf.newerServerPosition !== null

            await syncActiveBook(
              listenerApi.dispatch,
              currentBookUuid,
              dialogAlreadyShowing,
            )
          }
        }

        await forkApi.delay(ACTIVE_BOOK_SYNC_INTERVAL)
      }
    })

    await result
  },
})

// background: push dirty positions + statuses every 30s
startAppListening({
  predicate: () => true,
  effect: async (_, listenerApi) => {
    listenerApi.unsubscribe()

    const { result } = listenerApi.fork(async (forkApi) => {
      // eslint-disable-next-line no-constant-condition
      while (true) {
        if (AppState.currentState === "active") {
          const currentBookUuid = getCurrentlyPlayingBookUuid(
            listenerApi.getState(),
          )

          await syncDirtyPositions(
            listenerApi.dispatch,
            currentBookUuid ?? undefined,
          )

          await syncStatuses(listenerApi.dispatch)
        }

        await forkApi.delay(BACKGROUND_SYNC_INTERVAL)
      }
    })

    await result
  },
})

const remoteMatcher = isAnyOf(appForegrounded, mainRefreshed)

// pull remote positions on foreground
startAppListening({
  matcher: remoteMatcher,
  effect: async (_, listenerApi) => {
    listenerApi.cancelActiveListeners()

    const currentBookUuid = getCurrentlyPlayingBookUuid(
      listenerApi.getState(),
    )

    await pullRemotePositions(
      listenerApi.dispatch,
      currentBookUuid ?? undefined,
    )
  },
})

startAppListening({
  matcher: localApi.endpoints.updateStatus.matchFulfilled,
  effect: async (_, listenerApi) => {
    await syncStatuses(listenerApi.dispatch)
  },
})
