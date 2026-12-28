const SHARP_NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const
const FLAT_NOTES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"] as const

const NOTE_INDEX: Record<string, number> = {
  C: 0,
  "B#": 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  F: 5,
  "E#": 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
  Cb: 11,
}

const CHORD_TOKEN =
  /^(?:N\.?C\.?|[A-G](?:#|b)?(?:(?:maj|min|m|dim|aug|sus|add|M)|(?:\d+)|(?:sus[24])|(?:add\d+)|(?:maj7)|(?:m7b5)|(?:m7-5)|(?:m7)|(?:dim7)|(?:aug7)|(?:7sus4)|(?:7-5)|(?:[#b]\d+)|[+°ø])*(?:\/[A-G](?:#|b)?)?)$/i

const CHORD_ROOT = /^([A-G](?:#|b)?)(.*)$/i

export function normalizeChordToken(token: string): string {
  return token.replace(/^[([]+/, "").replace(/[)\],.;:]+$/, "")
}

export function isChordToken(token: string): boolean {
  return CHORD_TOKEN.test(normalizeChordToken(token))
}

export function isChordLine(line: string): boolean {
  const tokens = normalizeChordLine(line).trim().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) {
    return false
  }

  return tokens.every((token) => {
    if (token === "|" || token === "-" || token === "%" || token === "/" || token === ",") {
      return true
    }
    if (/^\(?x\d+\)?$/i.test(token) || /^\d+x$/i.test(token)) {
      return true
    }
    if (/^\|+$/.test(token) || /^\|[A-G]/i.test(token) || /\|$/.test(token)) {
      return token.split("|").filter(Boolean).every((part) => isChordToken(part) || part === "-")
    }
    return isChordToken(token)
  })
}

export function normalizeChordLine(line: string): string {
  return line
    .replace(/\u00a0/g, " ")
    .replace(/-(?=[A-G])/gi, "- ")
    .replace(/,(?=\s*[A-G])/gi, " ")
}

export function prefersFlats(sample: string | undefined): boolean {
  if (!sample) {
    return false
  }
  return /\b(?:F|Bb|Eb|Ab|Db|Gb|Cb|Dm|Gm|Cm|Fm|Bbm|Ebm)\b/.test(sample) || /\b[A-G]b/.test(sample)
}

export function transposeChord(chord: string, semitones: number, useFlats: boolean): string {
  const normalized = normalizeChordToken(chord)
  if (semitones === 0 || /^N\.?C\.?$/i.test(normalized)) {
    return chord
  }

  const slash = normalized.indexOf("/")
  const main = slash === -1 ? normalized : normalized.slice(0, slash)
  const bass = slash === -1 ? "" : normalized.slice(slash + 1)
  const transposed = `${transposeChordPart(main, semitones, useFlats)}${bass ? `/${transposeNote(bass, semitones, useFlats)}` : ""}`
  if (chord.startsWith("(") && chord.endsWith(")")) {
    return `(${transposed})`
  }
  return transposed
}

export function transposeNote(note: string, semitones: number, useFlats: boolean): string {
  const index = NOTE_INDEX[note]
  if (index === undefined) {
    return note
  }
  const next = (index + semitones + 120) % 12
  return useFlats ? FLAT_NOTES[next] : SHARP_NOTES[next]
}

export function transposeKey(key: string, semitones: number): string {
  const match = key.trim().match(/^([A-G](?:#|b)?)(.*)$/)
  if (!match) {
    return key
  }
  const [, root, rest] = match
  const useFlats = prefersFlats(key) || root.includes("b")
  return `${transposeNote(root, semitones, useFlats)}${rest}`
}

export function transposeChordLine(line: string, semitones: number, useFlats: boolean): string {
  if (semitones === 0) {
    return line
  }

  return line.replace(/\S+/g, (token) => (isChordToken(token) ? transposeChord(token, semitones, useFlats) : token))
}

function transposeChordPart(chord: string, semitones: number, useFlats: boolean): string {
  const match = chord.match(CHORD_ROOT)
  if (!match) {
    return chord
  }
  const [, root, rest] = match
  return `${transposeNote(root, semitones, useFlats)}${rest}`
}
