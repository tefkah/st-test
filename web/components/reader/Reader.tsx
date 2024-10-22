"use client"

import { UUID } from "@/uuid"
import {
  GuidedNavigationDocument,
  GuidedNavigationObject,
  HttpFetcher,
  Link,
  Locator,
  LocatorLocations,
  Manifest,
  Publication,
} from "@readium/shared"
import { useEffect, useRef, useState } from "react"
import styles from "./reader.module.css"
import "./reader.css"
import { useApiClient } from "@/hooks/useApiClient"
import { type EpubNavigator } from "@readium/navigator"
import TrackPlayer, { Event, State } from "react-native-track-player"

// Peripherals based on XBReader

export interface PCallbacks {
  moveTo: (direction: "left" | "right") => void
  menu: (show?: boolean) => void
  goProgression: (shiftKey?: boolean) => void
}

export default class Peripherals {
  private targets: Window[] = []
  private readonly callbacks: PCallbacks

  constructor(callbacks: PCallbacks) {
    this.callbacks = callbacks
  }

  destroy() {
    this.targets.forEach((t) => {
      this.unobserve(t)
    })
  }

  unobserve(item: Window | undefined) {
    if (!item) return
    item.removeEventListener("keydown", this.onkeydown, false)
    item.removeEventListener("keyup", this.onkeyup, false)
    this.targets = this.targets.filter((t) => t !== item)
  }

  observe(item: Window | undefined) {
    if (!item) return
    if (this.targets.includes(item)) return
    item.addEventListener("keydown", this.onkeydown, false)
    item.addEventListener("keyup", this.onkeyup, false)
    this.targets.push(item)
  }

  onkeyup = (e: KeyboardEvent) => {
    if (e.code === "Space") this.callbacks.goProgression(e.shiftKey)
    if (e.code === "Enter") this.callbacks.menu(true)
  }

  onkeydown = (e: KeyboardEvent) => {
    if (e.code === "ArrowRight") this.callbacks.moveTo("right")
    else if (e.code === "ArrowLeft") this.callbacks.moveTo("left")
  }
}

function findNodeFromFragment(
  ref: string | null,
  inNodes: GuidedNavigationObject[],
): GuidedNavigationObject | null {
  for (const node of inNodes) {
    if (node.role?.has("section")) {
      return findNodeFromFragment(ref, node.children ?? [])
    }
    if (ref === null || node.text?.includes(ref)) {
      return node
    }
  }
  return null
}

function findNodeFromClip(
  clipUrl: string,
  position: number,
  nodes: GuidedNavigationObject[],
): GuidedNavigationObject | null {
  for (const node of nodes) {
    if (node.role?.has("section")) {
      const found = findNodeFromClip(clipUrl, position, node.children ?? [])
      if (found === null) {
        return found
      }
    }

    const clip = node.clip
    const start = clip?.start
    if (!start) continue
    const end = clip.end
    if (!end) continue

    if (clip.audioResource === clipUrl && start <= position && end > position) {
      return node
    }
  }
  return null
}

async function locateFromPositions(publication: Publication, link: Link) {
  const readingOrderIndex = publication.readingOrder.findIndexWithHref(
    link.href,
  )
  const positions = await publication.positionsFromManifest()
  return positions[readingOrderIndex] ?? null
}

async function getFragment(
  publication: Publication,
  guide: GuidedNavigationDocument,
  clipUrl: string,
  position: number,
) {
  const node = findNodeFromClip(clipUrl, position, guide.guided ?? [])
  const text = node?.text
  if (!text) return null
  const [href, fragment] = text.split("#")
  if (!href || !fragment) {
    return null
  }

  const defaultLocator = new Locator({ href, type: "application/xhtml+xml" })
  const defaultFragment = {
    href,
    fragment,
    locator: defaultLocator,
  }
  const link = publication.linkWithHref(href)
  if (!link) return defaultFragment
  const resource = publication.get(link)
  const htmlContent = await resource.readAsString()
  if (!htmlContent) return defaultFragment
  const fragmentRegex = new RegExp(`id="${fragment}"`)
  const startOfFragment = htmlContent.match(fragmentRegex)?.index
  if (!startOfFragment) return defaultFragment
  const progression = startOfFragment / htmlContent.length
  const startOfChapterProgression = (
    await locateFromPositions(publication, link)
  )?.locations.totalProgression
  if (!startOfChapterProgression) return defaultFragment
  const chapterIndex = publication.readingOrder.findIndexWithHref(link.href)
  if (chapterIndex === -1) return defaultFragment

  const nextChapterIndex = chapterIndex + 1
  const startOfNextChapterProgression =
    nextChapterIndex === publication.readingOrder.items.length
      ? 1
      : (
          await locateFromPositions(
            publication,
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            publication.readingOrder.items[nextChapterIndex]!,
          )
        )?.locations.totalProgression ?? null
  if (startOfNextChapterProgression === null) return defaultFragment

  const totalProgression =
    startOfChapterProgression +
    (progression + (startOfNextChapterProgression - startOfChapterProgression))

  return {
    href,
    fragment,
    locator: new Locator({
      href,
      type: "application/xhtml+xml",
      locations: new LocatorLocations({
        fragments: [fragment],
        progression,
        totalProgression,
      }),
    }),
  }
}

type Props = {
  uuid: UUID
}

export function Reader({ uuid }: Props) {
  const apiClient = useApiClient()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const navigatorRef = useRef<EpubNavigator | null>(null)
  const [publication, setPublication] = useState<Publication | null>(null)
  const [guide, setGuide] = useState<GuidedNavigationDocument | null>(null)
  const guideRef = useRef(guide)
  guideRef.current = guide
  const publicationRef = useRef(publication)
  publicationRef.current = publication
  const trackPlayerIsSetUp = useRef(false)

  // const [, setNavigator] = useState<EpubNavigator | null>(null)

  useEffect(() => {
    if (!trackPlayerIsSetUp.current) return
    // eslint-disable-next-line @typescript-eslint/require-await
    async function PlaybackService() {
      TrackPlayer.addEventListener(Event.PlaybackProgressUpdated, async () => {
        const state = await TrackPlayer.getPlaybackState()
        if (state.state !== State.Playing) return

        if (!guideRef.current || !publicationRef.current) return

        const currentTrack = await TrackPlayer.getActiveTrack()
        if (!currentTrack) return

        const progress = await TrackPlayer.getProgress()
        const fragment = await getFragment(
          publicationRef.current,
          guideRef.current,
          currentTrack.url,
          progress.position,
        )
        if (!fragment) return

        navigatorRef.current?.go(fragment.locator, false, () => {})
      })

      TrackPlayer.addEventListener(Event.RemotePause, async () => {
        await TrackPlayer.pause()
      })

      TrackPlayer.addEventListener(Event.RemotePlay, async () => {
        await TrackPlayer.play()
      })

      TrackPlayer.addEventListener(Event.RemoteJumpBackward, async (event) => {
        const { position: currentPosition } = await TrackPlayer.getProgress()
        await TrackPlayer.seekTo(currentPosition - event.interval)
        if (!guideRef.current || !publicationRef.current) return

        const currentTrack = await TrackPlayer.getActiveTrack()
        if (!currentTrack) return

        const progress = await TrackPlayer.getProgress()
        const fragment = await getFragment(
          publicationRef.current,
          guideRef.current,
          currentTrack.url,
          progress.position,
        )
        if (!fragment) return

        navigatorRef.current?.go(fragment.locator, false, () => {})
      })

      TrackPlayer.addEventListener(Event.RemoteJumpForward, async (event) => {
        const { position: currentPosition } = await TrackPlayer.getProgress()
        await TrackPlayer.seekTo(currentPosition + event.interval)
        if (!guideRef.current || !publicationRef.current) return

        const currentTrack = await TrackPlayer.getActiveTrack()
        if (!currentTrack) return

        const progress = await TrackPlayer.getProgress()
        const fragment = await getFragment(
          publicationRef.current,
          guideRef.current,
          currentTrack.url,
          progress.position,
        )
        if (!fragment) return

        navigatorRef.current?.go(fragment.locator, false, () => {})
      })
    }

    TrackPlayer.registerPlaybackService(() => PlaybackService)

    const PLAYER_OPTIONS = {
      forwardJumpInterval: 15,
      backwardJumpInterval: 15,
    }

    async function initializePlayer() {
      try {
        await TrackPlayer.setupPlayer({
          autoHandleInterruptions: true,
        })

        await TrackPlayer.updateOptions({
          ...PLAYER_OPTIONS,
          progressUpdateEventInterval: 0.2,
        })
      } catch (error) {
        if (
          error instanceof Error &&
          error.message ===
            "The player has already been initialized via setupPlayer."
        ) {
          return
        }
        throw error
      }
    }

    void initializePlayer()
    trackPlayerIsSetUp.current = true
  }, [])

  useEffect(() => {
    const abortController = new AbortController()
    async function loadPublication() {
      const { EpubNavigator } = await import("@readium/navigator")
      if (abortController.signal.aborted) {
        return
      }
      const container = containerRef.current
      if (!container) return
      const currentUrl = new URL(window.location.href)
      const publicationUrl = new URL(
        `/api/read/${uuid}/manifest.json`,
        currentUrl.origin,
      )

      const fetcher = new HttpFetcher(undefined, publicationUrl.toString())
      const manifestLink = new Link({ href: "manifest.json" })

      const fetched = fetcher.get(manifestLink)
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const selfLink = (await fetched.link()).toURL(publicationUrl.toString())!
      // signal.aborted is mutable, so it may have changed since we last checked
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (abortController.signal.aborted) {
        return
      }
      const response = await fetched.readAsJSON()
      // signal.aborted is mutable, so it may have changed since we last checked
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (abortController.signal.aborted) {
        return
      }

      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const manifest = Manifest.deserialize(response as string)!
      manifest.setSelfLink(selfLink)
      const publication = new Publication({
        manifest: manifest,
        fetcher: fetcher,
      })
      setPublication(publication)
      const peripherals = new Peripherals({
        moveTo(direction) {
          if (direction === "right") {
            navigatorRef.current?.goRight(true, () => {})
          }
          if (direction === "left") {
            navigatorRef.current?.goLeft(true, () => {})
          }
        },
        menu() {
          //
        },
        goProgression() {
          navigatorRef.current?.goForward(true, () => {})
        },
      })
      navigatorRef.current = new EpubNavigator(container, publication, {
        frameLoaded() {
          navigatorRef.current?._cframes.forEach((frameManager) => {
            peripherals.observe(frameManager?.window)
          })
          peripherals.observe(window)
        },
        positionChanged(locator) {
          void apiClient.syncPosition(uuid, locator, Date.now())
          window.focus()
          const link = publication.readingOrder.findWithHref(locator.href)
          if (!link) return
          void publication.guideForLink(link).then((guide) => {
            console.log(guide)
            if (!guide) return
            setGuide(guide)
          })
        },
        tap() {
          return false
        },
        click() {
          return false
        },
        zoom() {},
        miscPointer() {},
        customEvent() {},
        handleLocator(locator) {
          const href = locator.href
          if (
            href.startsWith("http://") ||
            href.startsWith("https://") ||
            href.startsWith("mailto:") ||
            href.startsWith("tel:")
          ) {
            if (confirm(`Open "${href}" ?`)) window.open(href, "_blank")
          } else {
            console.warn("Unhandled locator", locator)
          }
          return false
        },
        textSelected(selection) {
          console.log("selection", selection)
        },
      })
      // setNavigator(navigator)
      await navigatorRef.current.load()
      // signal.aborted is mutable, so it may have changed since we last checked
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (abortController.signal.aborted) {
        await navigatorRef.current.destroy()
        return
      }
    }
    void loadPublication()
    return () => {
      abortController.abort()
      void navigatorRef.current?.destroy()
    }
  }, [apiClient, uuid])

  return (
    <>
      <div className={styles["wrapper"]}>
        <div className={styles["container"]} ref={containerRef}></div>
      </div>
      <footer></footer>
    </>
  )
}
