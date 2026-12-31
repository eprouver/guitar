import { useEffect, useRef, type ReactNode } from "react"

type HoloCardProps = {
  src: string
  alt: string
  children?: ReactNode
  onClick?: () => void
  disabled?: boolean
  reversed?: boolean
}

export function HoloCard({ src, alt, children, onClick, disabled, reversed }: HoloCardProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const interactingRef = useRef(false)
  const idleStartRef = useRef(0)

  useEffect(() => {
    const card = cardRef.current
    if (!card) {
      return
    }

    let frame = 0
    idleStartRef.current = performance.now()

    const setPose = (x: number, y: number) => {
      const rotateY = (x - 0.5) * 52
      const rotateX = (0.5 - y) * 40
      card.style.setProperty("--mx", `${(x * 100).toFixed(2)}%`)
      card.style.setProperty("--my", `${(y * 100).toFixed(2)}%`)
      card.style.setProperty("--rx", `${rotateX.toFixed(2)}deg`)
      card.style.setProperty("--ry", `${rotateY.toFixed(2)}deg`)
      card.style.setProperty("--hx", `${(x * 100).toFixed(2)}%`)
      card.style.setProperty("--hy", `${(y * 100).toFixed(2)}%`)
    }

    const pointFromEvent = (clientX: number, clientY: number) => {
      const box = card.getBoundingClientRect()
      const x = box.width === 0 ? 0.5 : (clientX - box.left) / box.width
      const y = box.height === 0 ? 0.5 : (clientY - box.top) / box.height
      setPose(clamp(x), clamp(y))
    }

    const onMouseMove = (event: MouseEvent) => {
      interactingRef.current = true
      pointFromEvent(event.clientX, event.clientY)
    }

    const onMouseLeave = () => {
      interactingRef.current = false
      idleStartRef.current = performance.now()
    }

    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0]
      if (!touch) {
        return
      }
      event.preventDefault()
      interactingRef.current = true
      pointFromEvent(touch.clientX, touch.clientY)
    }

    const onTouchEnd = () => {
      interactingRef.current = false
      idleStartRef.current = performance.now()
    }

    const tick = (now: number) => {
      if (!interactingRef.current) {
        const t = (now - idleStartRef.current) / 1000
        const x = 0.5 + Math.sin(t * 0.7) * 0.46
        const y = 0.5 + Math.cos(t * 0.5) * 0.36
        setPose(x, y)
      }
      frame = window.requestAnimationFrame(tick)
    }

    card.addEventListener("mousemove", onMouseMove)
    card.addEventListener("mouseleave", onMouseLeave)
    card.addEventListener("touchstart", onTouchMove, { passive: false })
    card.addEventListener("touchmove", onTouchMove, { passive: false })
    card.addEventListener("touchend", onTouchEnd)
    card.addEventListener("touchcancel", onTouchEnd)
    frame = window.requestAnimationFrame(tick)

    return () => {
      window.cancelAnimationFrame(frame)
      card.removeEventListener("mousemove", onMouseMove)
      card.removeEventListener("mouseleave", onMouseLeave)
      card.removeEventListener("touchstart", onTouchMove)
      card.removeEventListener("touchmove", onTouchMove)
      card.removeEventListener("touchend", onTouchEnd)
      card.removeEventListener("touchcancel", onTouchEnd)
    }
  }, [src])

  return (
    <div className="tarot-badge-wrap">
      <span className="tarot-stripe-peek" aria-hidden="true" />
      <span className="tarot-theme-badge">TAROT THEME</span>
      <div className={reversed ? "holo-scene is-reversed" : "holo-scene"}>
        <div
          ref={cardRef}
          className={reversed ? "holo-card is-reversed" : "holo-card"}
          role={onClick ? "button" : undefined}
          tabIndex={onClick && !disabled ? 0 : undefined}
          aria-disabled={disabled || undefined}
          onClick={disabled ? undefined : onClick}
          onKeyDown={onClick && !disabled ? (event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault()
              onClick()
            }
          } : undefined}
        >
          <img src={src} alt={alt} draggable={false} />
          <span className="holo-foil" aria-hidden="true" />
          <span className="holo-glare" aria-hidden="true" />
          {children}
        </div>
      </div>
    </div>
  )
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value))
}
