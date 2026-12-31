import { useEffect, useMemo, useRef, useState } from "react"
import { ChevronLeft, Minus, Pause, Play, Plus, Shuffle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { HoloCard } from "@/HoloCard"
import { DrumMachine } from "@/lib/drums"
import {
  formatTarotName,
  generateKaraokePrompt,
  renderProgression,
  tarotImageSrc,
  type KaraokePrompt,
} from "@/lib/karaoke"

export function KaraokeView() {
  const [prompt, setPrompt] = useState<KaraokePrompt>(() => generateKaraokePrompt())
  const [transpose, setTranspose] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [drumError, setDrumError] = useState("")
  const drumsRef = useRef<DrumMachine | null>(null)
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
    drumsRef.current?.update(prompt.genre.bpm, prompt.genre.feel)
  }, [prompt.genre.bpm, prompt.genre.feel])

  function generate() {
    setPrompt(generateKaraokePrompt())
    setTranspose(0)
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
      await drums.start(prompt.genre.bpm, prompt.genre.feel)
      setPlaying(true)
    } catch {
      setPlaying(false)
      setDrumError("Drums could not start in this browser.")
    }
  }

  const card = prompt.tarot

  return (
    <div className="karaoke-page">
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
        <Button className="karaoke-generate" onClick={generate}>
          <Shuffle />
          Generate
        </Button>
      </header>

      <p className="karaoke-prompt">{prompt.sentence}</p>

      <section className="karaoke-music" aria-label="Genre, progression, and drums">
        <div className="karaoke-meta">
          <Badge>{prompt.genre.name}</Badge>
          <span className="karaoke-roman">{prompt.progression.name}: {prompt.progression.roman}</span>
        </div>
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
          <span className="karaoke-tempo">{prompt.genre.bpm} BPM</span>
          <Button variant={playing ? "secondary" : "outline"} className="karaoke-drums" onClick={() => { void toggleDrums() }}>
            {playing ? <Pause /> : <Play />}
            {playing ? "Stop drums" : "Play drums"}
          </Button>
          {drumError ? <span className="karaoke-tempo">{drumError}</span> : null}
        </div>
      </section>

      <section className="karaoke-tarot" aria-label="Tarot theme">
        <HoloCard src={tarotImageSrc(card)} alt={formatTarotName(card)} />
        <div className="karaoke-tarot-copy">
        <div className="karaoke-tarot-intro">
          <p className="karaoke-kicker">Tarot theme</p>
          <h2>{formatTarotName(card)}</h2>
          <p className="karaoke-suit">Suit: {card.suit}</p>
          <p className="karaoke-keywords">
            {card.keywords.map((keyword) => (
              <Badge key={keyword} variant="outline">{keyword}</Badge>
            ))}
          </p>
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
        </div>
      </section>
    </div>
  )
}
