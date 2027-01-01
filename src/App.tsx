import { useEffect, useMemo, useRef, useState } from "react"
import { ChevronLeft, Minus, Pause, Play, Plus, Search } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  prefersFlats,
  transposeChordLine,
  transposeKey,
} from "@/lib/chords"
import type { ParsedSong, SongLine } from "@/lib/parseSong"
import { KaraokeView } from "@/KaraokeView"
import { getSong, songs } from "@/lib/songs"

const FONT_SIZES = [12, 14, 16, 18, 20, 22, 26, 30]
const DEFAULT_SCROLL_SPEED = 36
const MIN_SCROLL_SPEED = 12
const MAX_SCROLL_SPEED = 120

function scrollSpeedKey(songId: string) {
  return `songbook-scroll-speed:${songId}`
}

function readScrollSpeed(songId: string) {
  try {
    const raw = localStorage.getItem(scrollSpeedKey(songId))
    if (raw == null || raw === "") {
      return DEFAULT_SCROLL_SPEED
    }
    const stored = Number(raw)
    if (Number.isFinite(stored)) {
      return Math.min(MAX_SCROLL_SPEED, Math.max(MIN_SCROLL_SPEED, stored))
    }
  } catch {
    return DEFAULT_SCROLL_SPEED
  }
  return DEFAULT_SCROLL_SPEED
}

function writeScrollSpeed(songId: string, speed: number) {
  try {
    localStorage.setItem(scrollSpeedKey(songId), String(speed))
  } catch {
    // Local storage can be blocked; the in-memory speed still applies.
  }
}

export default function App() {
  const route = useHashRoute()
  const songId = route.startsWith("/song/") ? decodeURIComponent(route.slice("/song/".length)) : ""
  const song = songId ? getSong(songId) : undefined

  if (route === "/karaoke") {
    return <KaraokeView />
  }

  if (songs.length === 0) {
    return <EmptyLibrary />
  }

  if (songId && !song) {
    return <MissingSong id={songId} />
  }

  if (song) {
    return <SongView key={song.id} song={song} />
  }

  return <SongIndex />
}

function SongIndex() {
  const [query, setQuery] = useState("")
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) {
      return songs
    }
    return songs.filter((song) =>
      [song.meta.title, song.meta.key, song.fileName]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    )
  }, [query])

  return (
    <div className="songbook-page mx-auto flex min-h-svh w-full max-w-5xl flex-col px-4 py-6 sm:px-6">
      <header className="songbook-header mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-[0.22em] text-primary uppercase">Guitar songbook</p>
          <h1 className="songbook-title mt-2 font-heading text-3xl tracking-tight sm:text-4xl">Chords and lyrics</h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Open a chart, transpose it, and play from the page. Search the library, then add more
            <code className="mx-1 rounded bg-muted px-1.5 py-0.5 text-foreground">.txt</code>
            charts in the <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">songs</code> folder.
          </p>
        </div>
        <Badge variant="secondary">
          {filtered.length === songs.length ? `${songs.length} songs` : `${filtered.length} of ${songs.length}`}
        </Badge>
      </header>

      <a
        href="#/karaoke"
        className="songbook-invite mb-4 block rounded-xl p-4 transition-colors"
      >
        <p className="text-xs font-medium tracking-[0.22em] text-primary uppercase">Play a new song</p>
        <h2 className="mt-1 font-heading text-xl">Kamakazee Karaoke ♫</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Generate a random prompt, chord progression, tarot theme, and drum groove.
        </p>
      </a>

      <hr className="songbook-rule" />

      <label className="relative mb-4 block">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search title or key"
          className="h-11 pl-9"
          aria-label="Search songs"
        />
      </label>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-4 py-12 text-center">
          <p className="font-medium">No songs match that search.</p>
          <p className="mt-1 text-sm text-muted-foreground">Try a title or key like Am.</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {filtered.map((song) => (
            <li key={song.id}>
              <a
                href={`#/song/${song.id}`}
                className="songbook-card block rounded-xl p-4 transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-heading text-lg">{song.meta.title}</h2>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {song.meta.key ? <Badge variant="outline">{song.meta.key}</Badge> : null}
                    {song.meta.capo ? <Badge variant="secondary">Capo {song.meta.capo}</Badge> : null}
                  </div>
                </div>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function SongView({ song }: { song: ParsedSong }) {
  const [transpose, setTranspose] = useState(0)
  const [fontIndex, setFontIndex] = useState(() => (window.innerWidth < 640 ? 2 : 4))
  const [scrolling, setScrolling] = useState(false)
  const [scrollSpeed, setScrollSpeed] = useState(() => readScrollSpeed(song.id))
  const scrollerRef = useRef<HTMLDivElement>(null)
  const speedRef = useRef(scrollSpeed)
  const useFlats = prefersFlats(song.meta.key)
  const fontSize = FONT_SIZES[fontIndex]
  const displayKey = song.meta.key ? transposeKey(song.meta.key, transpose) : ""

  useEffect(() => {
    speedRef.current = scrollSpeed
  }, [scrollSpeed])

  useEffect(() => {
    if (!scrolling) {
      return
    }
    const node = scrollerRef.current
    if (!node) {
      return
    }

    let frame = 0
    let position = node.scrollTop
    let lastTime = performance.now()
    const tick = (now: number) => {
      const elapsed = Math.min(64, now - lastTime)
      lastTime = now
      position += (speedRef.current * elapsed) / 1000
      node.scrollTop = position
      if (node.scrollTop + node.clientHeight >= node.scrollHeight - 2) {
        setScrolling(false)
        return
      }
      frame = window.requestAnimationFrame(tick)
    }
    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [scrolling])

  return (
    <div className="flex h-svh flex-col overflow-hidden">
      <header className="song-view-header sticky top-0 z-10 backdrop-blur">
        <div className="song-view-toolbar mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => { window.location.hash = "#/" }} aria-label="Back to song list">
              <ChevronLeft />
            </Button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-heading text-xl sm:text-2xl">{song.meta.title}</h1>
            </div>
            <div className="hidden items-center gap-1.5 sm:flex">
              {displayKey ? <Badge>{displayKey}</Badge> : null}
              {song.meta.capo ? <Badge variant="secondary">Capo {song.meta.capo}</Badge> : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-border">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setTranspose((value) => value - 1)}
                disabled={transpose <= -11}
                aria-label="Transpose down"
              >
                <Minus />
              </Button>
              <span className="min-w-16 px-1 text-center text-xs font-medium">
                {transpose === 0 ? "Original" : `${transpose > 0 ? "+" : ""}${transpose}`}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setTranspose((value) => value + 1)}
                disabled={transpose >= 11}
                aria-label="Transpose up"
              >
                <Plus />
              </Button>
            </div>
            <div className="flex items-center rounded-lg border border-border">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setFontIndex((value) => Math.max(0, value - 1))}
                disabled={fontIndex === 0}
                aria-label="Smaller type"
              >
                <Minus />
              </Button>
              <span className="min-w-12 px-1 text-center text-xs font-medium">{fontSize}px</span>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setFontIndex((value) => Math.min(FONT_SIZES.length - 1, value + 1))}
                disabled={fontIndex === FONT_SIZES.length - 1}
                aria-label="Larger type"
              >
                <Plus />
              </Button>
            </div>
            <Button variant={scrolling ? "secondary" : "outline"} size="sm" onClick={() => setScrolling((value) => !value)}>
              {scrolling ? <Pause /> : <Play />}
              {scrolling ? "Pause" : "Auto-scroll"}
            </Button>
            <label className="song-speed flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
              <span className="text-xs font-medium whitespace-nowrap">Speed</span>
              <input
                type="range"
                min={MIN_SCROLL_SPEED}
                max={MAX_SCROLL_SPEED}
                step={2}
                value={scrollSpeed}
                onChange={(event) => {
                  const next = Number(event.target.value)
                  setScrollSpeed(next)
                  writeScrollSpeed(song.id, next)
                }}
                aria-label="Auto-scroll speed"
                className="song-speed-slider"
              />
              <span className="min-w-8 text-xs font-medium tabular-nums">{scrollSpeed}</span>
            </label>
          </div>
        </div>
      </header>

      <div ref={scrollerRef} className="min-h-0 flex-1 overflow-auto">
        <article className="song-chart-article mx-auto w-full max-w-5xl overflow-x-auto px-4 py-6 sm:px-6" style={{ fontSize }}>
          <div className="mb-5 flex flex-wrap gap-1.5 sm:hidden">
            {displayKey ? <Badge>{displayKey}</Badge> : null}
            {song.meta.capo ? <Badge variant="secondary">Capo {song.meta.capo}</Badge> : null}
          </div>
          <SongBody lines={song.lines} transpose={transpose} useFlats={useFlats} />
        </article>
      </div>
    </div>
  )
}

function SongBody({
  lines,
  transpose,
  useFlats,
}: {
  lines: SongLine[]
  transpose: number
  useFlats: boolean
}) {
  return (
    <div className="song-chart font-mono">
      {lines.map((line, index) => {
        if (line.type === "blank") {
          return <div key={index} className="song-chart-block h-4" />
        }
        if (line.type === "section") {
          return (
            <h2 key={index} className="song-chart-block pt-4 font-sans text-[0.8em] font-semibold tracking-[0.18em] text-primary uppercase">
              {line.text}
            </h2>
          )
        }
        if (line.type === "comment") {
          return (
            <p key={index} className="song-chart-block font-sans text-[0.85em] text-muted-foreground italic">
              {line.text}
            </p>
          )
        }
        if (line.type === "lyrics") {
          return (
            <p key={index} className="song-chart-block whitespace-pre-wrap text-foreground">
              {line.lyrics}
            </p>
          )
        }

        const chords = transposeChordLine(line.chords, transpose, useFlats)
        if (line.type === "chords") {
          return (
            <p key={index} className="song-chart-block whitespace-pre text-primary">
              {chords}
            </p>
          )
        }

        return (
          <div key={index} className="song-chart-block song-pair">
            <p className="whitespace-pre text-primary">{chords || " "}</p>
            <p className="whitespace-pre text-foreground">{line.lyrics}</p>
          </div>
        )
      })}
    </div>
  )
}

function EmptyLibrary() {
  return (
    <div className="mx-auto flex min-h-svh max-w-lg flex-col items-center justify-center px-6 text-center">
      <h1 className="font-heading text-3xl">No songs yet</h1>
      <p className="mt-3 text-muted-foreground">
        Add chord charts as <code>.txt</code> files in the <code>songs</code> folder, then rebuild the site.
      </p>
    </div>
  )
}

function MissingSong({ id }: { id: string }) {
  return (
    <div className="mx-auto flex min-h-svh max-w-lg flex-col items-center justify-center px-6 text-center">
      <h1 className="font-heading text-3xl">Song not found</h1>
      <p className="mt-3 text-muted-foreground">
        There is no chart named <span className="text-foreground">{id}</span>.
      </p>
      <Button className="mt-6" onClick={() => { window.location.hash = "#/" }}>
        Back to songs
      </Button>
    </div>
  )
}

function useHashRoute() {
  const [hash, setHash] = useState(() => window.location.hash.replace(/^#/, "") || "/")

  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash.replace(/^#/, "") || "/")
    window.addEventListener("hashchange", onHashChange)
    return () => window.removeEventListener("hashchange", onHashChange)
  }, [])

  return hash
}
