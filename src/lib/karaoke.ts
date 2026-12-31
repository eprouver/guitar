import characterData from "@/data/character.json"
import nounData from "@/data/nouns.json"
import settingData from "@/data/setting.json"
import tarotData from "@/data/tarot_interpretations.json"
import { prefersFlats, transposeChord, transposeKey } from "@/lib/chords"

export type DrumFeel = "shuffle" | "ballad" | "straight" | "swing" | "reggae" | "funk" | "drive" | "punk" | "disco"

export type TarotCard = {
  name: string
  suit: string
  rank: number | string
  keywords: string[]
  fortune_telling: string[]
  meanings: {
    light: string[]
    shadow: string[]
  }
}

export type Progression = {
  id: string
  name: string
  roman: string
  key: string
  chords: string[]
}

export type Genre = {
  id: string
  name: string
  bpm: number
  feel: DrumFeel
  progressionIds: string[]
}

export type MeaningSide = "light" | "shadow"

export type KaraokePrompt = {
  genre: Genre
  progression: Progression
  key: string
  character: string
  setting: string
  settingPhrase: string
  theme: string
  nouns: [string, string]
  tarot: TarotCard
  meaningSide: MeaningSide
  meaning: string
  sentence: string
}

const TIME_SETTINGS = new Set(["day", "night", "dawn", "dusk"])
const MASS_SETTINGS = new Set(["void", "water", "ocean"])

export const KEYS = ["C", "G", "D", "A", "E", "B", "F", "Bb", "Eb", "Ab", "Db", "Gb"] as const

export const PROGRESSIONS: Progression[] = [
  { id: "twelve-bar", name: "12-bar blues", roman: "I I I I  IV IV I I  V IV I V", key: "C", chords: ["C", "C", "C", "C", "F", "F", "C", "C", "G", "F", "C", "G"] },
  { id: "quick-change", name: "Quick-change blues", roman: "I IV I I  IV IV I I  V IV I V", key: "C", chords: ["C", "F", "C", "C", "F", "F", "C", "C", "G", "F", "C", "G"] },
  { id: "i-iv-v", name: "Three-chord rock", roman: "I – IV – V", key: "C", chords: ["C", "F", "G"] },
  { id: "axis", name: "Axis progression", roman: "I – V – vi – IV", key: "C", chords: ["C", "G", "Am", "F"] },
  { id: "sensitive", name: "Sensitive progression", roman: "vi – IV – I – V", key: "C", chords: ["Am", "F", "C", "G"] },
  { id: "fifties", name: "50s progression", roman: "I – vi – IV – V", key: "C", chords: ["C", "Am", "F", "G"] },
  { id: "pop-punk", name: "Pop-punk lift", roman: "I – IV – vi – V", key: "C", chords: ["C", "F", "Am", "G"] },
  { id: "two-five", name: "Jazz cadence", roman: "ii – V – I", key: "C", chords: ["Dm", "G", "C"] },
  { id: "doo-wop-jazz", name: "Circle turnaround", roman: "I – vi – ii – V", key: "C", chords: ["C", "Am", "Dm", "G"] },
  { id: "mix-drop", name: "Mixolydian rock", roman: "I – ♭VII – IV", key: "C", chords: ["C", "Bb", "F"] },
  { id: "double-plagal", name: "Double plagal", roman: "I – ♭VII – ♭VI – ♭VII", key: "C", chords: ["C", "Bb", "Ab", "Bb"] },
  { id: "rock-drop", name: "Descending rock", roman: "I – V – IV", key: "C", chords: ["C", "G", "F"] },
  { id: "royal-road", name: "Royal road", roman: "IV – V – iii – vi", key: "C", chords: ["F", "G", "Em", "Am"] },
  { id: "minor-blues", name: "Minor 12-bar", roman: "i i i i  iv iv i i  V iv i V", key: "Am", chords: ["Am", "Am", "Am", "Am", "Dm", "Dm", "Am", "Am", "E", "Dm", "Am", "E"] },
  { id: "aeolian", name: "Aeolian cadence", roman: "i – ♭VI – ♭VII", key: "Am", chords: ["Am", "F", "G"] },
  { id: "minor-vamp", name: "Minor vamp", roman: "i – iv – V", key: "Am", chords: ["Am", "Dm", "E"] },
  { id: "andalusian", name: "Andalusian cadence", roman: "i – VII – VI – V", key: "Am", chords: ["Am", "G", "F", "E"] },
  { id: "lament", name: "Lament bass", roman: "i – ♭VII – ♭VI – V", key: "Am", chords: ["Am", "G", "F", "E7"] },
  { id: "plagal-minor", name: "Borrowed minor", roman: "I – iii – IV – iv", key: "C", chords: ["C", "Em", "F", "Fm"] },
  { id: "folk-walk", name: "Folk walk-down", roman: "I – V – vi – iii – IV", key: "C", chords: ["C", "G", "Am", "Em", "F"] },
  { id: "soul-climb", name: "Soul climb", roman: "IV – I – V – vi", key: "C", chords: ["F", "C", "G", "Am"] },
  { id: "jazz-turn", name: "Jazz turnaround", roman: "ii – V – I – vi", key: "C", chords: ["Dm", "G", "C", "Am"] },
  { id: "doo-wop-close", name: "Doo-wop close", roman: "vi – ii – V – I", key: "C", chords: ["Am", "Dm", "G", "C"] },
  { id: "country-home", name: "Country home", roman: "I – IV – I – V", key: "C", chords: ["C", "F", "C", "G"] },
]

export const GENRES: Genre[] = [
  { id: "blues", name: "blues", bpm: 72, feel: "shuffle", progressionIds: ["twelve-bar", "quick-change", "i-iv-v", "country-home", "minor-blues", "rock-drop"] },
  { id: "ballad", name: "ballad", bpm: 66, feel: "ballad", progressionIds: ["axis", "sensitive", "fifties", "pop-punk", "plagal-minor", "soul-climb"] },
  { id: "folk", name: "folk", bpm: 92, feel: "straight", progressionIds: ["i-iv-v", "axis", "fifties", "country-home", "folk-walk", "rock-drop"] },
  { id: "country", name: "country", bpm: 108, feel: "straight", progressionIds: ["i-iv-v", "fifties", "rock-drop", "country-home", "axis", "quick-change"] },
  { id: "rock", name: "rock", bpm: 128, feel: "drive", progressionIds: ["i-iv-v", "axis", "rock-drop", "mix-drop", "double-plagal", "country-home"] },
  { id: "punk", name: "punk", bpm: 176, feel: "punk", progressionIds: ["i-iv-v", "rock-drop", "mix-drop", "double-plagal", "country-home", "pop-punk"] },
  { id: "pop", name: "pop", bpm: 116, feel: "straight", progressionIds: ["axis", "sensitive", "fifties", "pop-punk", "folk-walk", "soul-climb"] },
  { id: "jazz", name: "jazz", bpm: 120, feel: "swing", progressionIds: ["two-five", "doo-wop-jazz", "jazz-turn", "doo-wop-close", "plagal-minor", "fifties"] },
  { id: "reggae", name: "reggae", bpm: 78, feel: "reggae", progressionIds: ["axis", "mix-drop", "aeolian", "i-iv-v", "rock-drop", "andalusian"] },
  { id: "funk", name: "funk", bpm: 104, feel: "funk", progressionIds: ["i-iv-v", "mix-drop", "two-five", "country-home", "rock-drop", "quick-change"] },
  { id: "soul", name: "soul", bpm: 84, feel: "ballad", progressionIds: ["fifties", "pop-punk", "axis", "two-five", "plagal-minor", "soul-climb"] },
  { id: "metal", name: "metal", bpm: 148, feel: "drive", progressionIds: ["double-plagal", "aeolian", "andalusian", "mix-drop", "minor-vamp", "lament"] },
  { id: "indie", name: "indie", bpm: 118, feel: "straight", progressionIds: ["axis", "sensitive", "mix-drop", "aeolian", "soul-climb", "pop-punk"] },
  { id: "disco", name: "disco", bpm: 120, feel: "disco", progressionIds: ["axis", "sensitive", "pop-punk", "folk-walk", "fifties", "soul-climb"] },
]

const CHARACTERS = characterData.characters.map((character) => character.name)
const NOUNS = nounData.nouns.map((noun) => noun.toLowerCase())
const SETTINGS = settingData.settings.map((setting) => setting.name)
const TAROT = tarotData.tarot_interpretations as TarotCard[]

const PROGRESSION_BY_ID = new Map(PROGRESSIONS.map((progression) => [progression.id, progression]))

export function genreProgressionPairCount(): number {
  return GENRES.reduce((sum, genre) => sum + genre.progressionIds.length, 0)
}

export function karaokeCombinationCount(): number {
  return genreProgressionPairCount() * KEYS.length
}

export function progressionsForGenre(genre: Genre): Progression[] {
  return genre.progressionIds.map((id) => {
    const progression = PROGRESSION_BY_ID.get(id)
    if (!progression) {
      throw new Error(`Unknown progression ${id}`)
    }
    return progression
  })
}

export function generateKaraokePrompt(): KaraokePrompt {
  const genre = pick(GENRES)
  const progression = pick(progressionsForGenre(genre))
  const tarot = pick(TAROT)
  return withSentence({
    genre,
    progression,
    key: keyForProgression(progression, pick([...KEYS])),
    character: pick(CHARACTERS),
    setting: pick(SETTINGS),
    settingPhrase: "",
    theme: pickTheme(tarot),
    nouns: pickTwoNouns(),
    tarot,
    ...pickMeaning(tarot),
    sentence: "",
  })
}

export function rerollGenre(prompt: KaraokePrompt): KaraokePrompt {
  const genre = pickOther(GENRES, (item) => item.id === prompt.genre.id)
  const progression = pick(progressionsForGenre(genre))
  return withSentence({
    ...prompt,
    genre,
    progression,
    key: keyForProgression(progression, pick([...KEYS])),
  })
}

export function rerollKey(prompt: KaraokePrompt): KaraokePrompt {
  return withSentence({
    ...prompt,
    key: keyForProgression(prompt.progression, pickOther([...KEYS], (item) => keyForProgression(prompt.progression, item) === prompt.key)),
  })
}

export function rerollProgression(prompt: KaraokePrompt): KaraokePrompt {
  const progression = pickOther(progressionsForGenre(prompt.genre), (item) => item.id === prompt.progression.id)
  return withSentence({
    ...prompt,
    progression,
    key: keyForProgression(progression, majorKeyOf(prompt.key)),
  })
}

export function rerollTarot(prompt: KaraokePrompt): KaraokePrompt {
  const tarot = pickOther(TAROT, (item) => item.name === prompt.tarot.name)
  return withSentence({
    ...prompt,
    tarot,
    theme: pickTheme(tarot),
    ...pickMeaning(tarot),
  })
}

export function rerollTheme(prompt: KaraokePrompt): KaraokePrompt {
  return withSentence({
    ...prompt,
    theme: pickOther(prompt.tarot.keywords, (item) => item.toLowerCase() === prompt.theme).toLowerCase(),
  })
}

export function setTheme(prompt: KaraokePrompt, theme: string): KaraokePrompt {
  return withSentence({
    ...prompt,
    theme: theme.toLowerCase(),
  })
}

export function rerollCharacter(prompt: KaraokePrompt): KaraokePrompt {
  return withSentence({
    ...prompt,
    character: pickOther(CHARACTERS, (item) => item === prompt.character),
  })
}

export function rerollSetting(prompt: KaraokePrompt): KaraokePrompt {
  return withSentence({
    ...prompt,
    setting: pickOther(SETTINGS, (item) => item === prompt.setting),
  })
}

export function rerollNoun(prompt: KaraokePrompt, index: 0 | 1): KaraokePrompt {
  const other = prompt.nouns[index === 0 ? 1 : 0]
  const next = pickOther(NOUNS, (item) => item === prompt.nouns[index] || item === other)
  const nouns: [string, string] = index === 0 ? [next, prompt.nouns[1]] : [prompt.nouns[0], next]
  return withSentence({
    ...prompt,
    nouns,
  })
}

function withSentence(prompt: KaraokePrompt): KaraokePrompt {
  const settingPhrase = formatSetting(prompt.setting)
  const sentence = [
    `${capitalize(indefinite(prompt.genre.name))} ${prompt.genre.name} song`,
    `about ${indefinite(prompt.character)} ${prompt.character}`,
    settingPhrase,
    `who is thinking about ${prompt.theme}`,
    `and must mention ${prompt.nouns[0]} and ${prompt.nouns[1]}`,
  ].join(" ") + "."
  return {
    ...prompt,
    settingPhrase,
    sentence,
  }
}

export function renderProgression(progression: Progression, key: string, transpose: number): { key: string; chords: string[] } {
  const displayKey = transposeKey(key, transpose)
  const fromRoot = keyRoot(progression.key)
  const toRoot = keyRoot(key)
  const keyShift = interval(fromRoot, toRoot)
  const useFlats = prefersFlats(displayKey) || displayKey.includes("b")
  return {
    key: displayKey,
    chords: progression.chords.map((chord) => transposeChord(chord, keyShift + transpose, useFlats)),
  }
}

export function formatTarotName(card: TarotCard): string {
  return card.name.replace(/\b([a-z])/g, (letter) => letter.toUpperCase()).replace(/\bOf\b/g, "of")
}

const SUIT_FILE: Record<string, string> = {
  wands: "wands",
  cups: "cups",
  swords: "swords",
  coins: "pents",
}

const COURT_RANK: Record<string, string> = {
  page: "11",
  knight: "12",
  queen: "13",
  king: "14",
}

export function tarotImageFile(card: TarotCard): string {
  if (card.suit === "major") {
    return `maj${padRank(card.rank)}.jpg`
  }
  const suit = SUIT_FILE[card.suit]
  const rank = typeof card.rank === "number" ? padRank(card.rank) : COURT_RANK[String(card.rank)]
  if (!suit || !rank) {
    throw new Error(`No image mapping for ${card.name}`)
  }
  return `${suit}${rank}.jpg`
}

export function tarotImageSrc(card: TarotCard): string {
  return `${import.meta.env.BASE_URL}tarot/${tarotImageFile(card)}`
}

function keyForProgression(progression: Progression, majorKey: string): string {
  if (progression.key.endsWith("m")) {
    return `${transposeKey(majorKey, -3)}m`
  }
  return majorKey
}

function majorKeyOf(key: string): string {
  if (key.endsWith("m")) {
    return transposeKey(key.slice(0, -1), 3)
  }
  return key
}

function pickTheme(card: TarotCard): string {
  const keyword = pick(card.keywords)
  return keyword.toLowerCase()
}

function pickMeaning(card: TarotCard): { meaningSide: MeaningSide, meaning: string } {
  const meaningSide: MeaningSide = Math.random() < 0.5 ? "light" : "shadow"
  return {
    meaningSide,
    meaning: pick(card.meanings[meaningSide]),
  }
}

function pickTwoNouns(): [string, string] {
  const first = pick(NOUNS)
  let second = pick(NOUNS)
  while (second === first) {
    second = pick(NOUNS)
  }
  return [first, second]
}

function formatSetting(setting: string): string {
  return `${settingLead(setting)}${setting}`
}

export function settingLead(setting: string): string {
  if (TIME_SETTINGS.has(setting)) {
    return "at "
  }
  if (MASS_SETTINGS.has(setting)) {
    return "in the "
  }
  return indefinite(setting) === "an" ? "in an " : "in a "
}

export function indefinite(phrase: string): string {
  return /^[aeiou]/i.test(phrase) ? "an" : "a"
}

export function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function padRank(rank: number | string): string {
  const text = String(rank)
  return text.length < 2 ? `0${text}` : text
}

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)] as T
}

function pickOther<T>(items: T[], isCurrent: (item: T) => boolean): T {
  const options = items.filter((item) => !isCurrent(item))
  return pick(options.length > 0 ? options : items)
}

function keyRoot(key: string): string {
  const match = key.trim().match(/^([A-G](?:#|b)?)/)
  return match?.[1] ?? key
}

function interval(from: string, to: string): number {
  const notes = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
  const flats: Record<string, string> = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#" }
  const start = notes.indexOf(flats[from] ?? from)
  const end = notes.indexOf(flats[to] ?? to)
  if (start < 0 || end < 0) {
    return 0
  }
  return (end - start + 12) % 12
}
