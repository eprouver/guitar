import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react"
import { ChevronLeft, Minus, Pause, Play, Plus, Shuffle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { HoloCard } from "@/HoloCard"
import { DrumMachine } from "@/lib/drums"
import { HarpGliss } from "@/lib/harp"
import {
  capitalize,
  formatTarotName,
  generateKaraokePrompt,
  indefinite,
  renderProgression,
  rerollCharacter,
  rerollGenre,
  rerollKey,
  rerollNoun,
  rerollProgression,
  rerollSetting,
  rerollTarot,
  rerollTheme,
  setTheme,
  settingLead,
  tarotImageSrc,
  type KaraokePrompt,
} from "@/lib/karaoke"

const TEMPO_MIN = 50
const TEMPO_MAX = 200
const ENTER_MS = 280
const HOLD_MS = 520
const SETTLE_MS = 480

const WORD_IDS = [
  "genre",
  "character",
  "setting",
  "theme",
  "word-a",
  "word-b",
] as const

const DEAL_IDS = [...WORD_IDS, "tarot"] as const
const DIRECTIONS = ["left", "right", "top", "bottom"] as const

type WordId = (typeof WORD_IDS)[number]
type DealId = (typeof DEAL_IDS)[number]
type DealPhase = "entering" | "held" | "settling"
type Direction = (typeof DIRECTIONS)[number]

type DealState = {
  ids: DealId[]
  index: number
  phase: DealPhase
  directions: Partial<Record<DealId, Direction>>
}

type DealPose = {
  from: string
  hold: string
  scale: number
  rotate: number
}

type Rect = {
  left: number
  top: number
  width: number
  height: number
}

type FlyState = {
  id: DealId
  slot: Rect
  invert: string
  playing: boolean
  label: string
  value: string
  src: string
  reversed: boolean
}

export function KaraokeView() {
  const [prompt, setPrompt] = useState<KaraokePrompt>(() => generateKaraokePrompt())
  const [transpose, setTranspose] = useState(0)
  const [tempo, setTempo] = useState(() => prompt.genre.bpm)
  const [playing, setPlaying] = useState(false)
  const [drumError, setDrumError] = useState("")
  const [deal, setDeal] = useState<DealState | null>(null)
  const [pose, setPose] = useState<DealPose | null>(null)
  const [fly, setFly] = useState<FlyState | null>(null)
  const drumsRef = useRef<DrumMachine | null>(null)
  const harpRef = useRef<HarpGliss | null>(null)
  const stageRef = useRef<HTMLElement | null>(null)
  const poseRef = useRef<DealPose | null>(null)
  const dealEpochRef = useRef(0)
  const harpCueRef = useRef("")
  poseRef.current = pose
  const chart = useMemo(
    () => renderProgression(prompt.progression, prompt.key, transpose),
    [prompt, transpose],
  )

  useEffect(() => {
    const drums = new DrumMachine()
    const harp = new HarpGliss()
    drumsRef.current = drums
    harpRef.current = harp
    document.documentElement.classList.add("karaoke-open")
    document.body.classList.add("karaoke-open")
    return () => {
      drums.dispose()
      harp.dispose()
      document.documentElement.classList.remove("karaoke-open")
      document.body.classList.remove("karaoke-open")
    }
  }, [])

  useEffect(() => {
    drumsRef.current?.update(tempo, prompt.genre.feel)
  }, [tempo, prompt.genre.feel])

  useLayoutEffect(() => {
    if (!deal || deal.phase !== "entering") {
      return
    }
    const id = deal.ids[deal.index]
    const direction = deal.directions[id] ?? "top"
    setPose(measureDealPose(stageRef.current, id, direction))
  }, [deal, prompt])

  useEffect(() => {
    if (!deal || deal.phase !== "entering" || !pose) {
      return
    }
    if (prefersReducedMotion()) {
      return
    }
    const cue = `${dealEpochRef.current}:${deal.index}:${deal.ids[deal.index]}`
    if (harpCueRef.current === cue) {
      return
    }
    harpCueRef.current = cue
    harpRef.current?.play()
  }, [deal, pose])

  useEffect(() => {
    if (!deal) {
      return
    }
    const epoch = dealEpochRef.current
    if (deal.phase === "entering") {
      const timer = window.setTimeout(() => {
        if (dealEpochRef.current === epoch) {
          setDeal({ ...deal, phase: "held" })
        }
      }, ENTER_MS)
      return () => window.clearTimeout(timer)
    }
    if (deal.phase === "held") {
      const timer = window.setTimeout(() => {
        if (dealEpochRef.current === epoch) {
          beginSettle(deal, epoch)
        }
      }, HOLD_MS)
      return () => window.clearTimeout(timer)
    }
    const timer = window.setTimeout(() => {
      if (dealEpochRef.current !== epoch) {
        return
      }
      const nextIndex = deal.index + 1
      setFly(null)
      if (nextIndex < deal.ids.length) {
        setPose(null)
        setDeal({ ...deal, index: nextIndex, phase: "entering" })
        return
      }
      setDeal(null)
      setPose(null)
    }, SETTLE_MS)
    return () => window.clearTimeout(timer)
  }, [deal])

  useLayoutEffect(() => {
    if (!fly || fly.playing) {
      return
    }
    const frame = window.requestAnimationFrame(() => {
      setFly((current) => current ? { ...current, playing: true } : current)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [fly])

  useEffect(() => {
    if (!deal) {
      return
    }
    const epoch = dealEpochRef.current
    const budget = deal.ids.length * (ENTER_MS + HOLD_MS + SETTLE_MS) + 1200
    const timer = window.setTimeout(() => {
      if (dealEpochRef.current !== epoch) {
        return
      }
      setDeal(null)
      setPose(null)
      setFly(null)
    }, budget)
    return () => window.clearTimeout(timer)
  }, [deal])

  function beginSettle(current: DealState, epoch: number) {
    if (dealEpochRef.current !== epoch) {
      return
    }
    const id = current.ids[current.index]
    const nextFly = measureFly(stageRef.current, id, poseRef.current, prompt)
    if (!nextFly) {
      setDeal({ ...current, phase: "settling" })
      return
    }
    setFly(nextFly)
    setDeal({ ...current, phase: "settling" })
  }

  function applyPrompt(next: KaraokePrompt, resetTempo: boolean, ids: DealId[]) {
    setPrompt(next)
    if (resetTempo) {
      setTempo(next.genre.bpm)
    }
    dealEpochRef.current += 1
    if (prefersReducedMotion()) {
      setDeal(null)
      setPose(null)
      setFly(null)
      return
    }
    const directions: Partial<Record<DealId, Direction>> = {}
    for (const id of ids) {
      directions[id] = DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)]
    }
    setPose(null)
    setFly(null)
    setDeal({
      ids,
      index: 0,
      phase: "entering",
      directions,
    })
  }

  function redeal(id: DealId) {
    harpRef.current?.unlock()
    const item = wordCards(prompt).find((cardItem) => cardItem.id === id)
    if (id === "tarot") {
      applyPrompt(rerollTarot(prompt), false, ["tarot"])
      return
    }
    if (!item) {
      return
    }
    applyPrompt(item.reroll(prompt), id === "genre", [id])
  }

  function generate() {
    harpRef.current?.unlock()
    applyPrompt(generateKaraokePrompt(), true, [...DEAL_IDS])
    setTranspose(0)
  }

  function changeProgression() {
    setPrompt(rerollProgression(prompt))
    setTranspose(0)
  }

  function changeKey() {
    setPrompt(rerollKey(prompt))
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
  const words = wordCards(prompt)
  const activeId = deal?.ids[deal.index]

  return (
    <div
      className={[
        "karaoke-page",
        dealing ? "is-dealing" : "",
        deal ? `is-${deal.phase}` : "",
        fly ? "is-flying" : "",
      ].filter(Boolean).join(" ")}
    >
      <div className="karaoke-confetti" aria-hidden="true">
        <span className="confetti-squiggle" />
        <span className="confetti-tri confetti-tri-a" />
        <span className="confetti-tri confetti-tri-b" />
        <span className="confetti-plus confetti-plus-a" />
        <span className="confetti-plus confetti-plus-b" />
      </div>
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
      </header>

      <p className="karaoke-prompt">
        {capitalize(indefinite(prompt.genre.name))}{" "}
        <PromptWord tone="genre" disabled={dealing} onClick={() => redeal("genre")}>{prompt.genre.name}</PromptWord>
        {" song about "}
        {indefinite(prompt.character)}{" "}
        <PromptWord tone="character" disabled={dealing} onClick={() => redeal("character")}>{prompt.character}</PromptWord>
        {" "}
        {settingLead(prompt.setting)}
        <PromptWord tone="setting" disabled={dealing} onClick={() => redeal("setting")}>{prompt.setting}</PromptWord>
        {" who is thinking about "}
        <PromptWord tone="theme" disabled={dealing} onClick={() => redeal("theme")}>{prompt.theme}</PromptWord>
        {" and must mention "}
        <PromptWord tone="word" disabled={dealing} onClick={() => redeal("word-a")}>{prompt.nouns[0]}</PromptWord>
        {" and "}
        <PromptWord tone="word" disabled={dealing} onClick={() => redeal("word-b")}>{prompt.nouns[1]}</PromptWord>
        .
      </p>

      <section ref={stageRef} className="karaoke-stage" aria-label="Song prompt">
        <div className="karaoke-words">
          {words.map((item) => (
            <WordCard
              key={item.id}
              id={item.id}
              label={item.label}
              value={item.value}
              pose={activeId === item.id ? pose : null}
              dealClass={[dealClass(item.id, deal), activeId === item.id && pose ? "has-pose" : ""].filter(Boolean).join(" ")}
              disabled={dealing}
              onClick={() => redeal(item.id)}
            />
          ))}
        </div>
        <div className="karaoke-tarot-slot">
          <div className="tarot-definition">
            <p className="tarot-definition-text">{prompt.meaning}</p>
          </div>
          <div className="tarot-pair">
            <div
              className={["tarot-deal", "deal-piece", dealClass("tarot", deal), activeId === "tarot" && pose ? "has-pose" : ""].filter(Boolean).join(" ")}
              data-card-id="tarot"
              style={dealStyle(activeId === "tarot" ? pose : null)}
            >
              <HoloCard
                src={tarotImageSrc(card)}
                alt={formatTarotName(card)}
                disabled={dealing}
                reversed={prompt.meaningSide === "shadow"}
                onClick={() => {
                  harpRef.current?.unlock()
                  applyPrompt(rerollTarot(prompt), false, ["tarot"])
                }}
              />
            </div>
            <KeywordColumn
              keywords={card.keywords}
              theme={prompt.theme}
              dealing={dealing}
              onPick={(keyword) => {
                harpRef.current?.unlock()
                applyPrompt(setTheme(prompt, keyword), false, ["theme"])
              }}
            />
          </div>
        </div>
      </section>

      <section className="karaoke-music" aria-label="Chords, transpose, tempo, drums, and Generate">
        <div className="karaoke-chord-group">
          <p className="karaoke-chords">{chart.chords.join("   ")}</p>
          <div className="karaoke-chord-actions">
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
            <Button variant="outline" className="karaoke-music-action" disabled={dealing} onClick={changeProgression}>
              New progression
            </Button>
          </div>
        </div>
        <div className="karaoke-key-group">
          <Button variant="outline" className="karaoke-music-action karaoke-key-button" disabled={dealing} onClick={changeKey}>
            Change key
            <Badge>{chart.key}</Badge>
          </Button>
        </div>
        <div className="karaoke-tempo-group">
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
        <div className="karaoke-generate-group">
          <Button className="karaoke-generate" onClick={generate}>
            <Shuffle />
            Generate
          </Button>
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

      {fly ? (
        <div
          className={fly.playing ? "deal-fly is-playing" : "deal-fly"}
          data-fly-id={fly.id}
          style={{
            left: fly.slot.left,
            top: fly.slot.top,
            width: fly.slot.width,
            height: fly.slot.height,
            transform: fly.playing ? "translate(0px, 0px) rotate(0deg) scale(1)" : fly.invert,
          }}
        >
          {fly.id === "tarot" ? (
            <div className="tarot-badge-wrap">
              <span className="tarot-stripe-peek" aria-hidden="true" />
              <span className="tarot-theme-badge">TAROT THEME</span>
              <img className={fly.reversed ? "is-reversed" : undefined} src={fly.src} alt={fly.value} />
            </div>
          ) : (
            <span className={`word-card-face is-${fly.id}`}>
              <span className="prompt-card-label">{fly.label}</span>
              <span className="prompt-card-value">{fly.value}</span>
            </span>
          )}
        </div>
      ) : null}
    </div>
  )
}

function KeywordColumn({
  keywords,
  theme,
  dealing,
  onPick,
}: {
  keywords: string[]
  theme: string
  dealing: boolean
  onPick: (keyword: string) => void
}) {
  return (
    <div className="tarot-keywords">
      {keywords.map((keyword) => (
        <button
          key={keyword}
          type="button"
          className={keyword.toLowerCase() === theme ? "holo-keyword is-active" : "holo-keyword"}
          disabled={dealing}
          onClick={(event) => {
            event.stopPropagation()
            onPick(keyword)
          }}
        >
          {keyword}
        </button>
      ))}
    </div>
  )
}

function PromptWord({
  children,
  disabled,
  onClick,
  tone,
}: {
  children: ReactNode
  disabled: boolean
  onClick: () => void
  tone: "genre" | "character" | "setting" | "theme" | "word"
}) {
  return (
    <button type="button" className={`karaoke-prompt-link is-${tone}`} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  )
}

function WordCard({
  id,
  label,
  value,
  pose,
  dealClass: pieceClass,
  disabled,
  onClick,
}: {
  id: WordId
  label: string
  value: string
  pose: DealPose | null
  dealClass: string
  disabled: boolean
  onClick: () => void
}) {
  const faceRef = useRef<HTMLSpanElement>(null)
  const dealing = pieceClass.length > 0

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
      className={["word-card", "deal-piece", pieceClass].filter(Boolean).join(" ")}
      style={dealStyle(pose)}
      onClick={onClick}
      onMouseMove={tiltFromEvent}
      onMouseLeave={resetTilt}
      disabled={disabled}
    >
      <span ref={faceRef} className={`word-card-face is-${id}`}>
        <span className="prompt-card-label">{label}</span>
        <span className="prompt-card-value">{value}</span>
      </span>
    </button>
  )
}

function wordCards(prompt: KaraokePrompt) {
  return [
    { id: "genre" as const, label: "genre", value: prompt.genre.name, reroll: rerollGenre },
    { id: "character" as const, label: "main character", value: prompt.character, reroll: rerollCharacter },
    { id: "setting" as const, label: "setting", value: prompt.setting, reroll: rerollSetting },
    { id: "theme" as const, label: "experiencing", value: prompt.theme, reroll: rerollTheme },
    { id: "word-a" as const, label: "must use word", value: prompt.nouns[0], reroll: (current: KaraokePrompt) => rerollNoun(current, 0) },
    { id: "word-b" as const, label: "must use word", value: prompt.nouns[1], reroll: (current: KaraokePrompt) => rerollNoun(current, 1) },
  ]
}

function dealClass(id: DealId, deal: DealState | null): string {
  if (!deal || !deal.ids.includes(id)) {
    return ""
  }
  const index = deal.ids.indexOf(id)
  if (index < deal.index) {
    return "is-landed"
  }
  if (index > deal.index) {
    return "is-waiting"
  }
  if (deal.phase === "entering") {
    return "is-entering"
  }
  if (deal.phase === "held") {
    return "is-held"
  }
  return "is-flying"
}

function dealStyle(pose: DealPose | null): CSSProperties {
  const style: CSSProperties & Record<string, string> = {}
  if (pose) {
    style["--deal-from"] = pose.from
    style["--deal-hold"] = pose.hold
  }
  return style
}

function measureDealPose(stage: HTMLElement | null, id: DealId, direction: Direction): DealPose | null {
  if (!stage) {
    return null
  }
  const node = dealNode(stage, id)
  if (!node) {
    return null
  }
  const table = stage.getBoundingClientRect()
  const rect = node.getBoundingClientRect()
  const slotX = rect.left + rect.width / 2
  const slotY = rect.top + rect.height / 2
  const slotWidth = node.offsetWidth || rect.width
  const heldX = table.left + table.width / 2
  const heldY = Math.max(table.top + 120, Math.min(window.innerHeight * 0.38, table.top + table.height / 2))
  const target = id === "tarot" ? slotWidth : 560
  const scale = id === "tarot" ? 1 : Math.max(1.7, Math.min(2.8, target / Math.max(slotWidth, 1)))
  const rotate = direction === "left" || direction === "top" ? -6 : 6
  const dx = heldX - slotX
  const dy = heldY - slotY
  const slide = 180
  let fromX = dx
  let fromY = dy
  if (direction === "left") {
    fromX -= slide
  } else if (direction === "right") {
    fromX += slide
  } else if (direction === "top") {
    fromY -= slide
  } else {
    fromY += slide
  }
  return {
    from: `translate(${fromX.toFixed(1)}px, ${fromY.toFixed(1)}px) rotate(${rotate}deg) scale(0)`,
    hold: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${rotate}deg) scale(${scale.toFixed(2)})`,
    scale,
    rotate,
  }
}

function measureFly(
  stage: HTMLElement | null,
  id: DealId,
  pose: DealPose | null,
  prompt: KaraokePrompt,
): FlyState | null {
  if (!stage || !pose) {
    return null
  }
  const node = dealNode(stage, id)
  if (!node) {
    return null
  }
  const held = node.getBoundingClientRect()
  const slot = slotRect(node)
  const heldCenterX = held.left + held.width / 2
  const heldCenterY = held.top + held.height / 2
  const slotCenterX = slot.left + slot.width / 2
  const slotCenterY = slot.top + slot.height / 2
  const word = wordCards(prompt).find((item) => item.id === id)
  return {
    id,
    slot,
    invert: `translate(${(heldCenterX - slotCenterX).toFixed(1)}px, ${(heldCenterY - slotCenterY).toFixed(1)}px) rotate(${pose.rotate}deg) scale(${pose.scale.toFixed(2)})`,
    playing: false,
    label: word?.label ?? "tarot",
    value: id === "tarot" ? formatTarotName(prompt.tarot) : (word?.value ?? ""),
    src: id === "tarot" ? tarotImageSrc(prompt.tarot) : "",
    reversed: id === "tarot" && prompt.meaningSide === "shadow",
  }
}

function dealNode(stage: HTMLElement, id: DealId): HTMLElement | null {
  const node = stage.querySelector(`[data-card-id="${id}"]`)
  if (!(node instanceof HTMLElement)) {
    return null
  }
  if (id !== "tarot") {
    return node
  }
  const card = node.querySelector(".holo-card")
  return card instanceof HTMLElement ? card : node
}

function slotRect(node: HTMLElement): Rect {
  const host = node.closest("[data-card-id]")
  const target = host instanceof HTMLElement ? host : node
  const previous = target.style.transform
  target.style.transform = "none"
  const rect = node.getBoundingClientRect()
  target.style.transform = previous
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  }
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}
