import assert from "node:assert/strict"
import { test } from "node:test"
import { isChordLine, transposeChord, transposeKey } from "./chords.ts"
import { parseSong } from "./parseSong.ts"

test("detects chord lines and lyric lines", () => {
  assert.equal(isChordLine("G    C    G    D"), true)
  assert.equal(isChordLine("Walking down the county road"), false)
  assert.equal(isChordLine("Am  F  C  G"), true)
  assert.equal(isChordLine("(Bm)       (D)        Bm         D"), true)
  assert.equal(isChordLine("D - Bm -G - A"), true)
  assert.equal(isChordLine("Dm, C"), true)
  assert.equal(isChordLine("|G |Gaug||G |Gaug|"), true)
  assert.equal(isChordLine("Fmaj7  Bm7b5  Esus4"), true)
})

test("parses chords-over-lyrics charts", () => {
  const song = parseSong(
    "practice-road.txt",
    `Title: Practice Road
Key: G

[Verse]
G              C
Walking down the county road
`,
  )
  assert.equal(song.meta.title, "Practice Road")
  assert.equal(song.meta.key, "G")
  assert.equal(
    song.lines.some((line) => line.type === "pair" && line.chords.includes("G") && line.lyrics.includes("county road")),
    true,
  )
})

test("pairs a chord line with the lyric under a single blank line", () => {
  const song = parseSong(
    "blank-between.txt",
    `Title: Blank Between

G              C

Walking down the county road

Am

Home again
`,
  )
  assert.equal(
    song.lines.some((line) => line.type === "pair" && line.chords.includes("G") && line.lyrics.includes("county road")),
    true,
  )
  assert.equal(
    song.lines.some((line) => line.type === "pair" && line.chords.includes("Am") && line.lyrics.includes("Home again")),
    true,
  )
  assert.equal(song.lines.some((line) => line.type === "blank"), true)
})

test("parses inline ChordPro charts", () => {
  const song = parseSong(
    "late-shift.txt",
    `Title: Late Shift
Key: Am

[Intro]
[Am]  [F]  [C]  [G]

[Verse]
[Am]Coffee cooling by the [F]register light
`,
  )
  assert.equal(song.meta.title, "Late Shift")
  const pair = song.lines.find((line) => line.type === "pair" && line.lyrics.includes("Coffee cooling"))
  assert.ok(pair && pair.type === "pair")
  assert.match(pair.chords, /Am/)
  assert.match(pair.chords, /F/)
  const intro = song.lines.find((line) => line.type === "chords" && line.chords.includes("Am"))
  assert.ok(intro && intro.type === "chords")
  assert.equal(intro.chords, "Am    F    C    G")
})

test("parses inline parenthetical chords and capo lines", () => {
  const song = parseSong(
    "range-practice.txt",
    `Title: Range Practice

Capo 3rd fret

Oh(D) give me a home where the(G) buffalo(Gm) roam
VERSE I
G
Tumble out of bed
`,
  )
  assert.equal(song.meta.capo, "3")
  const pair = song.lines.find((line) => line.type === "pair" && line.lyrics.includes("give me a home"))
  assert.ok(pair && pair.type === "pair")
  assert.match(pair.chords, /D/)
  assert.match(pair.chords, /Gm/)
  assert.equal(song.lines.some((line) => line.type === "section" && /verse i/i.test(line.text)), true)
})

test("normalizes capo spellings to a fret number", () => {
  const cases: Array<[string, string]> = [
    ["Capo II", "2"],
    ["CAPO: II", "2"],
    ["capo 2nd fret", "2"],
    ["Capo 2nd fret.", "2"],
    ["Capo second fret", "2"],
    ["Capo on second fret:", "2"],
    ["Capo two", "2"],
    ["Capo 3rd fret", "3"],
    ["Capo: 4", "4"],
    ["Capo IV", "4"],
    ["Capo fifth fret", "5"],
  ]
  for (const [header, fret] of cases) {
    const song = parseSong("capo-spellings.txt", `Title: Capo Spellings\n${header}\n\nG\nPractice line\n`)
    assert.equal(song.meta.capo, fret, header)
    assert.equal(
      song.lines.some((line) => line.type === "lyrics" && /capo/i.test(line.lyrics)),
      false,
      header,
    )
  }
})

test("hides a repeated capo line in the chart body", () => {
  const song = parseSong(
    "capo-repeat.txt",
    `Title: Capo Repeat
Capo 2nd fret

[Verse]
Capo II
G
Practice line
`,
  )
  assert.equal(song.meta.capo, "2")
  assert.equal(
    song.lines.some((line) => line.type === "lyrics" && /capo/i.test(line.lyrics)),
    false,
  )
})

test("reads capo headers and labeled progressions", () => {
  const song = parseSong(
    "capo-practice.txt",
    `Title: Capo Practice
Capo:no capo

Chorus: C C G A
Play the changes
`,
  )
  assert.equal(song.meta.capo, "")
  assert.equal(song.lines.some((line) => line.type === "section" && line.text === "Chorus"), true)
  assert.equal(song.lines.some((line) => line.type === "chords" && line.chords.includes("C C G A")), true)
})

test("treats repeated chorus labels as sections", () => {
  const song = parseSong(
    "chorus-practice.txt",
    `Title: Chorus Practice

[CHORUS] x2
G
Play it again
`,
  )
  assert.equal(song.lines.some((line) => line.type === "section" && /chorus/i.test(line.text)), true)
})

test("does not treat spoken labels as chords", () => {
  const song = parseSong(
    "spoken-practice.txt",
    `Title: Spoken Practice

[Krusty:] Hey Hey
[G]Play the line
`,
  )
  assert.equal(song.lines.some((line) => line.type === "lyrics" && line.lyrics.includes("[Krusty:]")), true)
  assert.equal(song.lines.some((line) => line.type === "pair" && line.lyrics.includes("Play the line")), true)
})

test("transposes chords and keys", () => {
  assert.equal(transposeChord("G", 2, false), "A")
  assert.equal(transposeChord("Am", -2, false), "Gm")
  assert.equal(transposeChord("F#m7", 1, false), "Gm7")
  assert.equal(transposeChord("(Bm)", 2, false), "(C#m)")
  assert.equal(transposeKey("Am", 2), "Bm")
})
