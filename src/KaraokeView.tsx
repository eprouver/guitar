import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from "react"
import { flushSync } from "react-dom"
import { ChevronLeft, Minus, Pause, Play, Plus, Shuffle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { HoloCard } from "@/HoloCard"
import { DrumMachine } from "@/lib/drums"
import {
  formatTarotName,
  generateKaraokePrompt,
  renderProgression,
  rerollCharacter,
  rerollGenre,
  rerollKey,
  rerollNoun,
  rerollSetting,
  rerollTarot,
  rerollTheme,
  setTheme,
  tarotImageSrc,
  type KaraokePrompt,
} from "@/lib/karaoke"

const TEMPO_MIN = 50
const TEMPO_MAX = 200
const HOLD_MS = 340
const SETTLE_MS = 460
const STAGGER_MS = 70

const WORD_IDS = [
  "genre",
  "character",
  "setting",
  "theme",
  "word-a",
  "word-b",
  "key",
  "tarot-name",
] as const

const DEAL_IDS = [...WORD_IDS, "tarot"] as const

type WordId = (typeof WORD_IDS)[number]
type DealId = (typeof DEAL_IDS)[number]
type DealPhase = "held" | "settling"

type DealState = {
  ids: DealId[]
  phase: DealPhase
  viaViewTransition: boolean
}

type DealPose = {
  transform: string
  delay: number
}

export function KaraokeView() {
  const [prompt, setPrompt] = useState<KaraokePrompt>(() => generateKaraokePrompt())
  const [transpose, setTranspose] = useState(0)
  const [tempo, setTempo] = useState(() => prompt.genre.bpm)
  const [playing, setPlaying] = useState(false)
  const [drumError, setDrumError] = useState("")
  const [deal, setDeal] = useState<DealState | null>(null)
  const [poses, setPoses] = useState<Partial<Record<DealId, DealPose>>>({})
  const drumsRef = useRef<DrumMachine | null>(null)
  const stageRef = useRef<HTMLElement | null>(null)
  const chart = useMemo(
    () => renderProgression(prompt.progression, prompt.key, transpose),
    [prompt, transpose],
  )

  useEffect(() => {
    const drums = new DrumMachine()
    drumsRef.current = drums
    return () => drums.dispose()
  }, [])

  useEffect(() => {
    drumsRef.current?.update(tempo, prompt.genre.feel)
  }, [tempo, prompt.genre.feel])

  useLayoutEffect(() => {
    if (!deal || deal.phase !== "held") {
      return
    }
    setPoses(measureDealPoses(stageRef.current, deal.ids))
    deal.ids.forEach((id, index) => {
      document.documentElement.style.setProperty(`--deal-delay-${id}`, `${index * STAGGER_MS}ms`)
    })
  }, [deal, prompt])

  useEffect(() => {
    if (!deal) {
      return
    }
    if (deal.phase === "held") {
      const timer = window.setTimeout(() => beginSettle(deal), HOLD_MS)
      return () => window.clearTimeout(timer)
    }
    const lastDelay = Math.max(0, deal.ids.length - 1) * STAGGER_MS
    const timer = window.setTimeout(() => {
      setDeal(null)
      setPoses({})
    }, SETTLE_MS + lastDelay + 40)
    return () => window.clearTimeout(timer)
  }, [deal])

  function beginSettle(current: DealState) {
    const next: DealState = { ...current, phase: "settling" }
    if (current.viaViewTransition && supportsViewTransitions()) {
      startViewTransition(() => {
        flushSync(() => setDeal(next))
      })
      return
    }
    setDeal(next)
  }

  function applyPrompt(next: KaraokePrompt, resetTempo: boolean, ids: DealId[]) {
    setPrompt(next)
    if (resetTempo) {
      setTempo(next.genre.bpm)
    }
    if (prefersReducedMotion()) {
      setDeal(null)
      setPoses({})
      return
    }
    setPoses({})
    setDeal({
      ids,
      phase: "held",
      viaViewTransition: supportsViewTransitions(),
    })
  }

  function generate() {
    applyPrompt(generateKaraokePrompt(), true, [...DEAL_IDS])
    setTranspose(0)
  }

  function changeTempo(value: number) {
    const next = Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, value))
    setTempo(next)
    drumsRef.current?.update(next, prompt.genre.feel)
  }

  async function toggleDrums() {
    const drums = drumsRef.current
    if (!drums) {
      return
    }
    if (drums.isRunning) {
      drums.stop()
      setPlaying(false)
      return
    }
    try {
      setDrumError("")
      await drums.start(tempo, prompt.genre.feel)
      setPlaying(true)
    } catch {
      setPlaying(false)
      setDrumError("Drums could not start in this browser.")
    }
  }

  const card = prompt.tarot
  const dealing = deal !== null
  const words = wordCards(prompt, chart.key)
  const held = deal?.phase === "held"
  const settling = deal?.phase === "settling"

  return (
    <div
      className={[
        "karaoke-page",
        dealing ? "is-dealing" : "",
        held ? "is-held" : "",
        settling ? "is-settling" : "",
        deal?.viaViewTransition ? "uses-vt" : "",
      ].filter(Boolean).join(" ")}
    >
      <header className="karaoke-header">
        <Button
          variant="ghost"
          size="icon"
          className="karaoke-back"
          onClick={() => { window.location.hash = "#/" }}
          aria-label="Back to song list"
        >
          <ChevronLeft />
        </Button>
        <div className="karaoke-heading">
          <p className="karaoke-kicker">Guitar songbook</p>
          <h1>Kamakazee Karaoke</h1>
        </div>
        <Button className="karaoke-generate" onClick={generate} disabled={dealing}>
          <Shuffle />
          Generate
        </Button>
      </header>

      <p className="karaoke-prompt">{prompt.sentence}</p>

      <section ref={stageRef} className="karaoke-stage" aria-label="Song prompt">
        <div className="karaoke-words">
          {words.map((item, index) => (
            <WordCard
              key={item.id}
              id={item.id}
              label={item.label}
              value={item.value}
              pose={poses[item.id]}
              dealing={deal?.ids.includes(item.id) ?? false}
              held={held && (deal?.ids.includes(item.id) ?? false)}
              settling={settling && (deal?.ids.includes(item.id) ?? false)}
              delay={(deal?.ids.indexOf(item.id) ?? index) * STAGGER_MS}
              disabled={dealing}
              onClick={() => applyPrompt(item.reroll(prompt), item.id === "genre", [item.id])}
            />
          ))}
        </div>
        <div
          className={[
            "karaoke-tarot-slot",
            "deal-piece",
            deal?.ids.includes("tarot") ? "is-dealing" : "",
            held && deal?.ids.includes("tarot") ? "is-held" : "",
            settling && deal?.ids.includes("tarot") ? "is-settling" : "",
          ].filter(Boolean).join(" ")}
          data-card-id="tarot"
          style={dealStyle("tarot", poses.tarot, deal?.ids.includes("tarot") ? deal.ids.indexOf("tarot") * STAGGER_MS : 0, deal?.ids.includes("tarot") ?? false)}
        >
          <HoloCard
            src={tarotImageSrc(card)}
            alt={formatTarotName(card)}
            disabled={dealing}
            onClick={() => applyPrompt(rerollTarot(prompt), false, ["tarot"])}
          >
            <div className="holo-keywords">
              {card.keywords.map((keyword) => (
                <button
                  key={keyword}
                  type="button"
                  className={keyword.toLowerCase() === prompt.theme ? "holo-keyword is-active" : "holo-keyword"}
                  disabled={dealing}
                  onClick={(event) => {
                    event.stopPropagation()
                    applyPrompt(setTheme(prompt, keyword), false, ["theme"])
                  }}
                >
                  {keyword}
                </button>
              ))}
            </div>
          </HoloCard>
        </div>
      </section>

      <section className="karaoke-music" aria-label="Chords, transpose, tempo, and drums">
        <p className="karaoke-chords">{chart.chords.join("   ")}</p>
        <div className="karaoke-controls">
          <div className="karaoke-transpose">
            <Button
              variant="ghost"
              size="icon-sm"
              className="karaoke-step"
              onClick={() => setTranspose((value) => value - 1)}
              disabled={transpose <= -11}
              aria-label="Transpose down"
            >
              <Minus />
            </Button>
            <span>
              {transpose === 0 ? "Original" : `${transpose > 0 ? "+" : ""}${transpose}`}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              className="karaoke-step"
              onClick={() => setTranspose((value) => value + 1)}
              disabled={transpose >= 11}
              aria-label="Transpose up"
            >
              <Plus />
            </Button>
          </div>
          <Badge>{chart.key}</Badge>
          <label className="karaoke-tempo-slider">
            <span>Tempo</span>
            <input
              type="range"
              min={TEMPO_MIN}
              max={TEMPO_MAX}
              step={1}
              value={tempo}
              aria-label="Tempo in BPM"
              onChange={(event) => changeTempo(Number(event.target.value))}
            />
            <span className="karaoke-tempo-value">{tempo} BPM</span>
          </label>
          <Button variant={playing ? "secondary" : "outline"} className="karaoke-drums" onClick={() => { void toggleDrums() }}>
            {playing ? <Pause /> : <Play />}
            {playing ? "Stop drums" : "Play drums"}
          </Button>
          {drumError ? <span className="karaoke-tempo">{drumError}</span> : null}
        </div>
      </section>

      <section className="karaoke-tarot-copy" aria-label="Tarot description">
        <div className="karaoke-tarot-intro">
          <p className="karaoke-kicker">Tarot theme</p>
          <h2>{formatTarotName(card)}</h2>
          <p className="karaoke-suit">Suit: {card.suit}</p>
          <div>
            <h3>Fortune telling</h3>
            <ul>
              {card.fortune_telling.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="karaoke-meanings">
          <div>
            <h3>Light</h3>
            <ul>
              {card.meanings.light.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Shadow</h3>
            <ul>
              {card.meanings.shadow.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  )
}

function WordCard({
  id,
  label,
  value,
  pose,
  dealing,
  held,
  settling,
  delay,
  disabled,
  onClick,
}: {
  id: WordId
  label: string
  value: string
  pose?: DealPose
  dealing: boolean
  held: boolean
  settling: boolean
  delay: number
  disabled: boolean
  onClick: () => void
}) {
  const faceRef = useRef<HTMLSpanElement>(null)

  function tiltFromEvent(event: MouseEvent<HTMLButtonElement>) {
    const face = faceRef.current
    if (!face || dealing) {
      return
    }
    const box = event.currentTarget.getBoundingClientRect()
    const x = box.width === 0 ? 0.5 : (event.clientX - box.left) / box.width
    const y = box.height === 0 ? 0.5 : (event.clientY - box.top) / box.height
    face.style.setProperty("--tilt-x", `${((0.5 - y) * 10).toFixed(2)}deg`)
    face.style.setProperty("--tilt-y", `${((x - 0.5) * 12).toFixed(2)}deg`)
  }

  function resetTilt() {
    const face = faceRef.current
    if (!face) {
      return
    }
    face.style.setProperty("--tilt-x", "7deg")
    face.style.setProperty("--tilt-y", "-8deg")
  }

  return (
    <button
      type="button"
      data-card-id={id}
      className={[
        "word-card",
        "deal-piece",
        dealing ? "is-dealing" : "",
        held ? "is-held" : "",
        settling ? "is-settling" : "",
      ].filter(Boolean).join(" ")}
      style={dealStyle(id, pose, delay, dealing)}
      onClick={onClick}
      onMouseMove={tiltFromEvent}
      onMouseLeave={resetTilt}
      disabled={disabled}
    >
      <span ref={faceRef} className="word-card-face">
        <span className="prompt-card-label">{label}</span>
        <span className="prompt-card-value">{value}</span>
      </span>
    </button>
  )
}

function wordCards(prompt: KaraokePrompt, displayKey: string) {
  return [
    { id: "genre" as const, label: "genre", value: prompt.genre.name, reroll: rerollGenre },
    { id: "character" as const, label: "main character", value: prompt.character, reroll: rerollCharacter },
    { id: "setting" as const, label: "setting", value: prompt.setting, reroll: rerollSetting },
    { id: "theme" as const, label: "experiencing", value: prompt.theme, reroll: rerollTheme },
    { id: "word-a" as const, label: "must use word", value: prompt.nouns[0], reroll: (current: KaraokePrompt) => rerollNoun(current, 0) },
    { id: "word-b" as const, label: "must use word", value: prompt.nouns[1], reroll: (current: KaraokePrompt) => rerollNoun(current, 1) },
    { id: "key" as const, label: "key", value: displayKey, reroll: rerollKey },
    { id: "tarot-name" as const, label: "tarot", value: formatTarotName(prompt.tarot), reroll: rerollTarot },
  ]
}

function dealStyle(id: DealId, pose: DealPose | undefined, delay: number, dealing: boolean): CSSProperties {
  const style: CSSProperties & Record<string, string> = {
    "--deal-delay": `${delay}ms`,
  }
  if (pose) {
    style["--deal-transform"] = pose.transform
  }
  if (dealing) {
    style.viewTransitionName = `deal-${id}`
  }
  return style
}

function measureDealPoses(stage: HTMLElement | null, ids: DealId[]): Partial<Record<DealId, DealPose>> {
  const poses: Partial<Record<DealId, DealPose>> = {}
  if (!stage) {
    return poses
  }
  const table = stage.getBoundingClientRect()
  ids.forEach((id, index) => {
    const node = stage.querySelector(`[data-card-id="${id}"]`)
    if (!node) {
      return
    }
    const rect = node.getBoundingClientRect()
    const slotX = rect.left + rect.width / 2
    const slotY = rect.top + rect.height / 2
    const fan = (index - (ids.length - 1) / 2) * Math.min(78, table.width / Math.max(ids.length + 1, 2))
    const heldX = table.left + table.width * 0.46 + fan
    const heldY = table.top + Math.min(78, table.height * 0.18) + (index % 2) * 16
    const rotate = (index % 2 === 0 ? -1 : 1) * (7 + (index % 3) * 2)
    const scale = ids.length === 1 ? 1.22 : 1.34
    poses[id] = {
      transform: `translate(${(heldX - slotX).toFixed(1)}px, ${(heldY - slotY).toFixed(1)}px) rotate(${rotate}deg) scale(${scale})`,
      delay: index * STAGGER_MS,
    }
  })
  return poses
}

function supportsViewTransitions(): boolean {
  return typeof (document as Document & { startViewTransition?: unknown }).startViewTransition === "function"
}

function startViewTransition(update: () => void) {
  const start = (document as Document & { startViewTransition: (callback: () => void) => void }).startViewTransition
  start.call(document, update)
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}
