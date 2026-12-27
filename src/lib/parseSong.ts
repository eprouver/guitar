import { isChordLine } from "./chords.ts"

export type SongMeta = {
  title: string
  artist: string
  key: string
  capo: string
}

export type SongLine =
  | { type: "blank" }
  | { type: "section"; text: string }
  | { type: "comment"; text: string }
  | { type: "pair"; chords: string; lyrics: string }
  | { type: "chords"; chords: string }
  | { type: "lyrics"; lyrics: string }

export type ParsedSong = {
  id: string
  fileName: string
  meta: SongMeta
  lines: SongLine[]
  source: string
}

const META_LINE = /^(title|artist|key|capo)\s*:\s*(.+)$/i
const SECTION_LINE = /^(?:\[([^\]]+)\]|((?:verse|chorus|bridge|intro|outro|pre-chorus|prechorus|hook|solo|instrumental|interlude|tag|ending|refrain)(?:\s+\d+)?)\s*:)$/i
const INLINE_CHORD = /\[([^\]]+)\]/g

export function slugFromFileName(fileName: string): string {
  return fileName.replace(/\.txt$/i, "")
}

export function parseSong(fileName: string, source: string): ParsedSong {
  const normalized = source.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n")
  const rawLines = normalized.split("\n")
  const meta: SongMeta = {
    title: titleFromFileName(fileName),
    artist: "",
    key: "",
    capo: "",
  }

  let index = 0
  let sawTitle = false
  while (index < rawLines.length) {
    const line = rawLines[index].trim()
    if (!line) {
      index += 1
      continue
    }
    const metaMatch = line.match(META_LINE)
    if (!metaMatch) {
      break
    }
    const field = metaMatch[1].toLowerCase() as keyof SongMeta
    meta[field] = metaMatch[2].trim()
    if (field === "title") {
      sawTitle = true
    }
    index += 1
  }

  if (!sawTitle) {
    const firstContent = rawLines.slice(index).find((line) => line.trim())
    if (firstContent && !isChordLine(firstContent) && !SECTION_LINE.test(firstContent.trim()) && !firstContent.includes("[")) {
      meta.title = firstContent.trim()
      index = rawLines.indexOf(firstContent) + 1
      const maybeArtist = rawLines[index]?.trim()
      if (maybeArtist && !isChordLine(maybeArtist) && !SECTION_LINE.test(maybeArtist) && !META_LINE.test(maybeArtist)) {
        meta.artist = maybeArtist
        index += 1
      }
    }
  }

  const lines: SongLine[] = []
  for (; index < rawLines.length; index += 1) {
    const raw = rawLines[index]
    const trimmed = raw.trim()

    if (!trimmed) {
      if (lines.at(-1)?.type !== "blank") {
        lines.push({ type: "blank" })
      }
      continue
    }

    if (trimmed.startsWith("#")) {
      lines.push({ type: "comment", text: trimmed.replace(/^#\s?/, "") })
      continue
    }

    const sectionMatch = trimmed.match(SECTION_LINE)
    if (sectionMatch && !isChordLine(trimmed)) {
      lines.push({ type: "section", text: sectionMatch[1] ?? sectionMatch[2] })
      continue
    }

    if (hasInlineChords(trimmed)) {
      lines.push(...pairFromInline(trimmed))
      continue
    }

    if (isChordLine(raw)) {
      const next = rawLines[index + 1]
      if (next !== undefined && next.trim() && !isChordLine(next) && !SECTION_LINE.test(next.trim()) && !next.trim().startsWith("#")) {
        lines.push({ type: "pair", chords: raw.replace(/\s+$/, ""), lyrics: next.replace(/\s+$/, "") })
        index += 1
      } else {
        lines.push({ type: "chords", chords: raw.replace(/\s+$/, "") })
      }
      continue
    }

    lines.push({ type: "lyrics", lyrics: raw.replace(/\s+$/, "") })
  }

  while (lines.at(-1)?.type === "blank") {
    lines.pop()
  }

  return {
    id: slugFromFileName(fileName),
    fileName,
    meta,
    lines,
    source: normalized,
  }
}

function titleFromFileName(fileName: string): string {
  return slugFromFileName(fileName)
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function hasInlineChords(line: string): boolean {
  INLINE_CHORD.lastIndex = 0
  return INLINE_CHORD.test(line)
}

function pairFromInline(line: string): SongLine[] {
  const lyricsChars: string[] = []
  const placements: { at: number; chord: string }[] = []
  let index = 0

  while (index < line.length) {
    if (line[index] === "[") {
      const end = line.indexOf("]", index)
      if (end !== -1) {
        placements.push({ at: lyricsChars.length, chord: line.slice(index + 1, end) })
        index = end + 1
        continue
      }
    }
    lyricsChars.push(line[index])
    index += 1
  }

  const lyrics = lyricsChars.join("")
  if (placements.length === 0) {
    return [{ type: "lyrics", lyrics: line }]
  }

  if (!lyrics.trim()) {
    return [{ type: "chords", chords: placements.map((placement) => placement.chord).join("    ") }]
  }

  let chords = ""
  for (const placement of placements) {
    let at = placement.at
    if (chords.length > at) {
      at = chords.endsWith(" ") ? chords.length : chords.length + 1
    }
    chords = chords.padEnd(at, " ") + placement.chord
  }

  return [{ type: "pair", chords: chords.replace(/\s+$/, ""), lyrics: lyrics.replace(/\s+$/, "") }]
}
