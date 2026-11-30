import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import type { PlayEvent } from '../store/game-store'
import { CardArt } from './CardArt'
import { CardFace } from './CardFace'
import { reducedMotion } from './motion'

export const PLAY_MS = 420
export const REDUCED_MS = 120
export const FLIP_MS = 140
const SETTLE_MS = 120
const CARD_W = 92
const CARD_H = 126

interface Path {
  x: number
  y: number
  dx: number
  dy: number
  lift: number
}

const pick = (selector: string) => document.querySelector(selector)

function centre(el: Element | null) {
  if (!el) return null
  const rect = el.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

function source(event: PlayEvent): Element | null {
  return event.player === 0
    ? pick(`[data-card-ids~="${event.cards[0].id}"]`)
    : (pick(`[data-player-id="${event.player}"] .opponent-avatar`) ??
        pick(`[data-player-id="${event.player}"]`))
}

function target(event: PlayEvent): Element | null {
  if (event.to === null) return pick('[data-drop="discard"]')
  if (event.to === 0) return pick('[data-hand="0"]')
  return (
    pick(`[data-player-id="${event.to}"] .opponent-avatar`) ??
    pick(`[data-player-id="${event.to}"]`)
  )
}

function pathFor(event: PlayEvent): Path {
  const from = centre(source(event)) ?? {
    x: innerWidth / 2,
    y: innerHeight / 2,
  }
  const to = centre(target(event)) ?? from
  const distance = Math.hypot(to.x - from.x, to.y - from.y)
  return {
    x: from.x - CARD_W / 2,
    y: from.y - CARD_H / 2,
    dx: to.x - from.x,
    dy: to.y - from.y,
    lift: Math.min(64, distance * 0.14),
  }
}

export function PlayFlight({
  event,
  onDone,
}: {
  event: PlayEvent
  onDone: () => void
}) {
  const reduced = reducedMotion()
  const flip = event.flip === true
  const total = reduced ? REDUCED_MS : PLAY_MS + (flip ? FLIP_MS : 0)
  // The table is already on screen when the packet mounts, so the anchors
  // can be measured once before the first paint.
  const [path] = useState<Path>(() => pathFor(event))
  const [stage, setStage] = useState<'flying' | 'landed'>(
    reduced ? 'landed' : 'flying',
  )

  useEffect(() => {
    if (reduced) {
      const timer = setTimeout(onDone, REDUCED_MS)
      return () => clearTimeout(timer)
    }
    const land = setTimeout(() => setStage('landed'), total - SETTLE_MS)
    const done = setTimeout(onDone, total)
    return () => {
      clearTimeout(land)
      clearTimeout(done)
    }
  }, [reduced, total, onDone])

  const start = reduced
    ? {
        ...path,
        x: path.x + path.dx,
        y: path.y + path.dy,
        dx: 0,
        dy: 0,
      }
    : path

  return (
    <div
      className="flight-layer"
      data-testid="play-flight"
      data-stage={stage}
      data-reduced={reduced}
      data-flip={flip}
      aria-hidden="true"
    >
      <div
        className="flight-packet"
        style={
          {
            left: start.x,
            top: start.y,
            '--dx': `${start.dx}px`,
            '--dy': `${start.dy}px`,
          } as CSSProperties
        }
      >
        <div
          className="flight-arc"
          style={{ '--lift': `${path.lift}px` } as CSSProperties}
        >
          {event.cards.map((card, i) => (
            <span
              key={card.id}
              className="flight-card"
              data-testid="flight-card"
              data-top={i === event.cards.length - 1}
              style={
                {
                  '--i': i,
                  '--n': event.cards.length,
                } as CSSProperties
              }
            >
              {flip ? (
                <span className="flight-flip" data-testid="flight-flip">
                  <span className="flight-back" data-testid="flight-back">
                    <CardArt kind="boom" />
                  </span>
                  <span className="flight-face">
                    <CardFace kind={card.kind} />
                  </span>
                </span>
              ) : event.faceDown ? (
                <span className="flight-back" data-testid="flight-back">
                  <CardArt kind="boom" />
                </span>
              ) : (
                <CardFace kind={card.kind} />
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}