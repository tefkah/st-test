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
import { serverApi } from "@/store/serverApi"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"
import { type UUID } from "@/uuid"

import { startAppListening } from "./listenerMiddleware"

const BACKGROUND_SYNC_INTERVAL = 10_000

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

/**
 * push all dirty positions to the server
 * on conflict silently accept the server's position into the local database
 */
async function pushDirtyPositions(dispatch: AppDispatch) {
  const positions = await getDirtyDownloadedPositions()

  for (const position of positions) {
    const result = await pushPosition(dispatch, position)

    if (result === "conflict") {
      try {
        const serverPos = await fetchServerPosition(
          dispatch,
          position.bookUuid,
          position.serverUuid!,
        )
        await acceptServerPosition(
          position.bookUuid,
          JSON.stringify(serverPos.locator),
          serverPos.timestamp,
        )
      } catch {
        logger.debug("Failed to resolve conflict for", position.bookUuid)
      }
    }
  }
}

async function pushDirtyStatuses(dispatch: AppDispatch) {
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


/**
 * pull all remote positions into the local database
 * ooes NOT show any UI just silently updates local state
 */
async function pullAllRemotePositions(dispatch: AppDispatch) {
  const positions = await getAllDownloadedPositions()

  for (const position of positions) {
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

export async function syncPositions(dispatch: AppDispatch) {
  await pushDirtyPositions(dispatch)
  await pushDirtyStatuses(dispatch)
}


// background loop push dirty positions + statuses every 10s
startAppListening({
  predicate: () => true,
  effect: async (_, listenerApi) => {
    listenerApi.unsubscribe()

    const { result } = listenerApi.fork(async (forkApi) => {
      // eslint-disable-next-line no-constant-condition
      while (true) {
        if (AppState.currentState === "active") {
          await pushDirtyPositions(listenerApi.dispatch)
          await pushDirtyStatuses(listenerApi.dispatch)
        }

        await forkApi.delay(BACKGROUND_SYNC_INTERVAL)
      }
    })

    await result
  },
})

// on foreground / pull-to-refresh pull all remote positions
startAppListening({
  matcher: isAnyOf(appForegrounded, mainRefreshed),
  effect: async (_, listenerApi) => {
    listenerApi.cancelActiveListeners()
    await pullAllRemotePositions(listenerApi.dispatch)
  },
})

// on book open pull that book's position and show dialog if newer
startAppListening({
  actionCreator: bookshelfSlice.actions.bookOpened,
  effect: async (action, listenerApi) => {
    const { bookUuid } = action.payload

    const position = await getDownloadedPositionForBook(bookUuid)
    if (!position?.serverUuid) return

    // If we have a dirty local position, push it first
    if (position.dirty === "true") {
      const result = await pushPosition(listenerApi.dispatch, position)

      if (result !== "conflict") {
        return
      }
    }

    try {
      const serverPos = await fetchServerPosition(
        listenerApi.dispatch,
        position.bookUuid,
        position.serverUuid!,
      )

      const isDifferent = !areLocatorsEqual(position.locator, serverPos.locator)
      const serverIsNewer = serverPos.timestamp > position.timestamp

      if (isDifferent && serverIsNewer) {
        listenerApi.dispatch(
          bookshelfSlice.actions.newerServerPositionDetected({
            bookUuid: position.bookUuid,
            locator: serverPos.locator,
            timestamp: serverPos.timestamp,
            progression:
              serverPos.locator.locations?.totalProgression ?? 0,
          }),
        )
      } else if (position.dirty === "true") {
        // conflict but positions match  clear dirty flag
        await setPositionClean(position.bookUuid)
      }
    } catch {
      logger.debug("Failed to check server position on book open")
    }
  },
})

startAppListening({
  matcher: localApi.endpoints.updateStatus.matchFulfilled,
  effect: async (_, listenerApi) => {
    await pushDirtyStatuses(listenerApi.dispatch)
  },
})