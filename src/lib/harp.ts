type AudioContextCtor = typeof AudioContext

const NOTES = [392, 440, 493.88, 587.33, 659.25, 783.99, 880, 987.77]

export class HarpGliss {
  private context: AudioContext | null = null

  unlock(): void {
    const context = this.ensureContext()
    if (context && context.state === "suspended") {
      void context.resume()
    }
  }

  play(): void {
    const context = this.ensureContext()
    if (!context) {
      return
    }
    if (context.state === "suspended") {
      void context.resume()
    }
    const start = context.currentTime + 0.01
    NOTES.forEach((frequency, index) => {
      this.pluck(context, frequency, start + index * 0.028)
    })
  }

  dispose(): void {
    if (this.context) {
      void this.context.close()
      this.context = null
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.context) {
      return this.context
    }
    const ctor = audioContextConstructor()
    if (!ctor) {
      return null
    }
    this.context = new ctor()
    return this.context
  }

  private pluck(context: AudioContext, frequency: number, time: number): void {
    const oscillator = context.createOscillator()
    const overtone = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = "triangle"
    overtone.type = "sine"
    oscillator.frequency.setValueAtTime(frequency, time)
    overtone.frequency.setValueAtTime(frequency * 2, time)
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(0.038, time + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.22)
    oscillator.connect(gain)
    overtone.connect(gain)
    gain.connect(context.destination)
    oscillator.start(time)
    overtone.start(time)
    oscillator.stop(time + 0.24)
    overtone.stop(time + 0.24)
  }
}

function audioContextConstructor(): AudioContextCtor | undefined {
  const extra = window as Window & { webkitAudioContext?: AudioContextCtor }
  return window.AudioContext ?? extra.webkitAudioContext
}
