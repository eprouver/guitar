import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { isChordLine, transposeChord, transposeKey } from "./chords.ts"
import { parseSong } from "./parseSong.ts"

test("detects chord lines and lyric lines", () => {
  assert.equal(isChordLine("G    C    G    D"), true)
  assert.equal(isChordLine("Walking down the county road"), false)
  assert.equal(isChordLine("Am  F  C  G"), true)
})

test("parses chords-over-lyrics charts", () => {
  const song = parseSong("county-road.txt", readFileSync(new URL("../../songs/county-road.txt", import.meta.url), "utf8"))
  assert.equal(song.meta.title, "County Road")
  assert.equal(song.meta.key, "G")
  assert.equal(song.lines.some((line) => line.type === "pair" && line.chords.includes("G") && line.lyrics.includes("county road")), true)
})

test("parses inline ChordPro charts", () => {
  const song = parseSong("late-shift.txt", readFileSync(new URL("../../songs/late-shift.txt", import.meta.url), "utf8"))
  assert.equal(song.meta.title, "Late Shift")
  const pair = song.lines.find((line) => line.type === "pair" && line.lyrics.includes("Coffee cooling"))
  assert.ok(pair && pair.type === "pair")
  assert.match(pair.chords, /Am/)
  assert.match(pair.chords, /F/)
  const intro = song.lines.find((line) => line.type === "chords" && line.chords.includes("Am"))
  assert.ok(intro && intro.type === "chords")
  assert.equal(intro.chords, "Am    F    C    G")
})

test("transposes chords and keys", () => {
  assert.equal(transposeChord("G", 2, false), "A")
  assert.equal(transposeChord("Am", -2, false), "Gm")
  assert.equal(transposeChord("F#m7", 1, false), "Gm7")
  assert.equal(transposeKey("Am", 2), "Bm")
})
