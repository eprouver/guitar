import type { DrumFeel } from "@/lib/karaoke"

type AudioContextCtor = typeof AudioContext

type Pattern = {
  steps: number
  swing: number
  kick: number[]
  snare: number[]
  hat: number[]
  openHat?: number[]
}

const PATTERNS: Record<DrumFeel, Pattern> = {
  shuffle: {
    steps: 12,
    swing: 0.62,
    kick: [0, 6, 7],
    snare: [3, 9],
    hat: [0, 2, 3, 5, 6, 8, 9, 11],
  },
  ballad: {
    steps: 8,
    swing: 0.5,
    kick: [0, 5],
    snare: [4],
    hat: [0, 2, 4, 6],
  },
  straight: {
    steps: 8,
    swing: 0.5,
    kick: [0, 4],
    snare: [2, 6],
    hat: [0, 1, 2, 3, 4, 5, 6, 7],
  },
  swing: {
    steps: 12,
    swing: 0.66,
    kick: [0, 7],
    snare: [3, 9],
    hat: [0, 2, 3, 5, 6, 8, 9, 11],
  },
  reggae: {
    steps: 8,
    swing: 0.5,
    kick: [4],
    snare: [4],
    hat: [0, 2, 4, 6],
    openHat: [1, 3, 5, 7],
  },
  funk: {
    steps: 16,
    swing: 0.5,
    kick: [0, 6, 10],
    snare: [4, 12],
    hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  },
  drive: {
    steps: 8,
    swing: 0.5,
    kick: [0, 3, 4],
    snare: [2, 6],
    hat: [0, 1, 2, 3, 4, 5, 6, 7],
  },
  punk: {
    steps: 8,
    swing: 0.5,
    kick: [0, 2, 4, 6],
    snare: [1, 3, 5, 7],
    hat: [0, 1, 2, 3, 4, 5, 6, 7],
  },
  disco: {
    steps: 8,
    swing: 0.5,
    kick: [0, 2, 4, 6],
    snare: [2, 6],
    hat: [0, 1, 2, 3, 4, 5, 6, 7],
    openHat: [1, 3, 5, 7],
  },
}

export class DrumMachine {
  private context: AudioContext | null = null
  private timer = 0
  private nextTime = 0
  private step = 0
  private bpm = 100
  private feel: DrumFeel = "straight"
  private running = false

  get isRunning(): boolean {
    return this.running
  }

  async start(bpm: number, feel: DrumFeel): Promise<void> {
    this.bpm = bpm
    this.feel = feel
    const context = this.ensureContext()
    if (context.state === "suspended") {
      try {
        await context.resume()
      } catch {
        // Older browsers may reject resume outside a trusted gesture.
      }
    }
    if (this.running) {
      return
    }
    this.running = true
    this.step = 0
    this.nextTime = context.currentTime + 0.05
    this.scheduler()
  }

  stop(): void {
    this.running = false
    if (this.timer) {
      window.clearTimeout(this.timer)
      this.timer = 0
    }
  }

  update(bpm: number, feel: DrumFeel): void {
    this.bpm = bpm
    this.feel = feel
  }

  dispose(): void {
    this.stop()
    if (this.context) {
      void this.context.close()
      this.context = null
    }
  }

  private ensureContext(): AudioContext {
    if (this.context) {
      return this.context
    }
    const ctor = audioContextConstructor()
    if (!ctor) {
      throw new Error("Web Audio is not available in this browser")
    }
    this.context = new ctor()
    return this.context
  }

  private scheduler = (): void => {
    const context = this.context
    if (!this.running || !context) {
      return
    }
    const pattern = PATTERNS[this.feel]
    while (this.nextTime < context.currentTime + 0.12) {
      this.playStep(context, pattern, this.step, this.nextTime)
      this.nextTime += this.stepDuration(pattern, this.step)
      this.step = (this.step + 1) % pattern.steps
    }
    this.timer = window.setTimeout(this.scheduler, 25)
  }

  private stepDuration(pattern: Pattern, step: number): number {
    const beat = 60 / this.bpm
    const subdivision = pattern.steps === 12 ? beat / 3 : pattern.steps === 16 ? beat / 4 : beat / 2
    if (pattern.swing === 0.5 || pattern.steps === 12) {
      return subdivision
    }
    const even = step % 2 === 0
    return even ? subdivision * pattern.swing * 2 : subdivision * (1 - pattern.swing) * 2
  }

  private playStep(context: AudioContext, pattern: Pattern, step: number, time: number): void {
    if (pattern.kick.includes(step)) {
      this.kick(context, time)
    }
    if (pattern.snare.includes(step)) {
      this.snare(context, time)
    }
    if (pattern.hat.includes(step)) {
      this.hat(context, time, false)
    }
    if (pattern.openHat?.includes(step)) {
      this.hat(context, time, true)
    }
  }

  private kick(context: AudioContext, time: number): void {
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = "sine"
    oscillator.frequency.setValueAtTime(140, time)
    oscillator.frequency.exponentialRampToValueAtTime(42, time + 0.12)
    gain.gain.setValueAtTime(0.9, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start(time)
    oscillator.stop(time + 0.2)
  }

  private snare(context: AudioContext, time: number): void {
    const noise = this.noise(context, 0.16)
    const filter = context.createBiquadFilter()
    const gain = context.createGain()
    filter.type = "highpass"
    filter.frequency.value = 900
    gain.gain.setValueAtTime(0.45, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14)
    noise.connect(filter)
    filter.connect(gain)
    gain.connect(context.destination)
    noise.start(time)
    noise.stop(time + 0.16)

    const tone = context.createOscillator()
    const toneGain = context.createGain()
    tone.type = "triangle"
    tone.frequency.setValueAtTime(180, time)
    toneGain.gain.setValueAtTime(0.18, time)
    toneGain.gain.exponentialRampToValueAtTime(0.001, time + 0.08)
    tone.connect(toneGain)
    toneGain.connect(context.destination)
    tone.start(time)
    tone.stop(time + 0.1)
  }

  private hat(context: AudioContext, time: number, open: boolean): void {
    const duration = open ? 0.18 : 0.05
    const noise = this.noise(context, duration)
    const filter = context.createBiquadFilter()
    const gain = context.createGain()
    filter.type = "highpass"
    filter.frequency.value = 6000
    gain.gain.setValueAtTime(open ? 0.16 : 0.12, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration)
    noise.connect(filter)
    filter.connect(gain)
    gain.connect(context.destination)
    noise.start(time)
    noise.stop(time + duration)
  }

  private noise(context: AudioContext, duration: number): AudioBufferSourceNode {
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * duration), context.sampleRate)
    const data = buffer.getChannelData(0)
    for (let index = 0; index < data.length; index += 1) {
      data[index] = Math.random() * 2 - 1
    }
    const source = context.createBufferSource()
    source.buffer = buffer
    return source
  }
}

function audioContextConstructor(): AudioContextCtor | undefined {
  const extra = window as Window & { webkitAudioContext?: AudioContextCtor }
  return window.AudioContext ?? extra.webkitAudioContext
}
