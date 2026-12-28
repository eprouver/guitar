import { isChordLine, isChordToken, normalizeChordLine } from "./chords.ts"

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
const CAPO_LINE = /^capo(?:\s*:|\s+on)?\s*(.+)$/i
const SECTION_LINE =
  /^(?:\[([^\]]+)\]|((?:verse|chorus|bridge|intro|outro|pre-chorus|prechorus|hook|solo|instrumental|interlude|tag|ending|refrain|coro|repeat chorus)(?:\s+[ivx\d]+)?))\s*:?\s*(?:x\d+)?\s*-*$/i
const INLINE_MARK = /\[([^\]]+)\]|\(([A-G][^)]*)\)/g

export function slugFromFileName(fileName: string): string {
  return fileName.replace(/\.(txt|html)$/i, "")
}

export function parseSong(fileName: string, source: string): ParsedSong {
  const normalized = source.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\u00a0/g, " ")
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
    if (metaMatch) {
      const field = metaMatch[1].toLowerCase() as keyof SongMeta
      meta[field] = field === "capo" ? cleanCapo(metaMatch[2]) : metaMatch[2].trim()
      if (field === "title") {
        sawTitle = true
      }
      index += 1
      continue
    }
    const capoMatch = line.match(CAPO_LINE)
    if (capoMatch) {
      meta.capo = cleanCapo(capoMatch[1])
      index += 1
      continue
    }
    break
  }

  if (!sawTitle) {
    const firstContent = rawLines.slice(index).find((line) => line.trim())
    if (
      firstContent &&
      looksLikeTitle(firstContent, meta.title) &&
      !isChordLine(firstContent) &&
      !SECTION_LINE.test(firstContent.trim())
    ) {
      meta.title = firstContent.trim()
      index = rawLines.indexOf(firstContent) + 1
    }
  } else {
    const firstContentIndex = rawLines.findIndex((line, lineIndex) => lineIndex >= index && line.trim())
    if (firstContentIndex !== -1 && rawLines[firstContentIndex].trim().toLowerCase() === meta.title.toLowerCase()) {
      index = firstContentIndex + 1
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

    const capoMatch = trimmed.match(CAPO_LINE)
    if (capoMatch && !meta.capo) {
      meta.capo = cleanCapo(capoMatch[1])
      continue
    }

    const sectionMatch = trimmed.match(SECTION_LINE)
    if (sectionMatch && !isChordLine(trimmed) && !isChordToken(sectionMatch[1] ?? "")) {
      lines.push({ type: "section", text: sectionMatch[1] ?? sectionMatch[2] })
      continue
    }

    const labeledChords = trimmed.match(
      /^((?:verse|chorus|bridge|intro|outro|pre-chorus|prechorus|hook|solo|refrain|coro)(?:\s+[ivx\d]+)?)\s*:\s*(.+)$/i,
    )
    if (labeledChords && isChordLine(labeledChords[2])) {
      lines.push({ type: "section", text: labeledChords[1] })
      lines.push({ type: "chords", chords: normalizeChordLine(labeledChords[2]).trim() })
      continue
    }

    const chordWithNote = trimmed.match(/^(\S+)\s+(\(.+\))$/)
    if (chordWithNote && isChordToken(chordWithNote[1]) && !isChordToken(chordWithNote[2])) {
      lines.push({ type: "chords", chords: chordWithNote[1] })
      lines.push({ type: "comment", text: chordWithNote[2] })
      continue
    }

    if (hasInlineChords(trimmed)) {
      lines.push(...pairFromInline(trimmed))
      continue
    }

    if (isChordLine(raw)) {
      const chords = normalizeChordLine(raw).replace(/\s+$/, "")
      const next = rawLines[index + 1]
      if (
        next !== undefined &&
        next.trim() &&
        !isChordLine(next) &&
        !SECTION_LINE.test(next.trim()) &&
        !next.trim().startsWith("#") &&
        !CAPO_LINE.test(next.trim())
      ) {
        lines.push({ type: "pair", chords, lyrics: next.replace(/\s+$/, "") })
        index += 1
      } else {
        lines.push({ type: "chords", chords })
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

function looksLikeTitle(line: string, fileTitle: string): boolean {
  const trimmed = line.trim()
  if (trimmed.length > 60 || /[.!?]$/.test(trimmed)) {
    return false
  }
  const compact = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "")
  return compact(trimmed) === compact(fileTitle) || compact(fileTitle).includes(compact(trimmed))
}

function cleanCapo(value: string): string {
  const cleaned = value.replace(/[:.]+$/, "").trim()
  if (/^(no capo|none|0)$/i.test(cleaned)) {
    return ""
  }
  return cleaned
}

function hasInlineChords(line: string): boolean {
  INLINE_MARK.lastIndex = 0
  for (const match of line.matchAll(INLINE_MARK)) {
    const chord = match[1] ?? match[2]
    if (chord && isChordToken(chord)) {
      return true
    }
  }
  return false
}

function pairFromInline(line: string): SongLine[] {
  const lyricsChars: string[] = []
  const placements: { at: number; chord: string }[] = []
  let index = 0

  while (index < line.length) {
    if (line[index] === "[") {
      const end = line.indexOf("]", index)
      if (end !== -1) {
        const chord = line.slice(index + 1, end)
        if (isChordToken(chord)) {
          placements.push({ at: lyricsChars.length, chord })
          index = end + 1
          continue
        }
      }
    }
    if (line[index] === "(") {
      const end = line.indexOf(")", index)
      if (end !== -1) {
        const chord = line.slice(index + 1, end)
        if (isChordToken(chord)) {
          placements.push({ at: lyricsChars.length, chord })
          index = end + 1
          continue
        }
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
