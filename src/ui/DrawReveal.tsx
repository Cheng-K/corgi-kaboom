import { useEffect, useState } from 'react'
import type { DrawEvent } from '../store/game-store'
import { CardArt } from './CardArt'
import { CardFace } from './CardFace'

export const SUSPENSE_MS = 1100
export const REVEAL_MS = 1000
export const LEAVE_MS = 300
export const REDUCED_MS = 800

type Stage = 'back' | 'face' | 'leaving'

function reducedMotion() {
  return (
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ??
    false
  )
}

export function DrawReveal({
  event,
  playerName,
  onDone,
}: {
  event: DrawEvent
  playerName: string
  onDone: () => void
}) {
  const reduced = reducedMotion()
  const [stage, setStage] = useState<Stage>(
    reduced && event.reveal ? 'face' : 'back',
  )
  const boom = event.card.kind === 'boom'

  useEffect(() => {
    if (reduced) {
      const timer = setTimeout(onDone, REDUCED_MS)
      return () => clearTimeout(timer)
    }
    const timers: ReturnType<typeof setTimeout>[] = []
    if (event.reveal) {
      timers.push(setTimeout(() => setStage('face'), SUSPENSE_MS))
      timers.push(
        setTimeout(() => setStage('leaving'), SUSPENSE_MS + REVEAL_MS),
      )
      timers.push(
        setTimeout(
          onDone,
          SUSPENSE_MS + REVEAL_MS + LEAVE_MS,
        ),
      )
    } else {
      timers.push(
        setTimeout(() => setStage('leaving'), SUSPENSE_MS),
      )
      timers.push(setTimeout(onDone, SUSPENSE_MS + LEAVE_MS))
    }
    return () => timers.forEach(clearTimeout)
  }, [event.reveal, reduced, onDone])

  const face = event.reveal && stage !== 'back'
  const boomVisible = boom && face
  const label = boomVisible
    ? 'Boom Corgi!'
    : event.player === 0
      ? 'You drew'
      : `${playerName} drew a card`

  return (
    <div
      className="draw-stage"
      data-stage={stage}
      data-fly={event.player === 0}
      data-boom={boomVisible}
      data-testid="draw-stage"
    >
      <p className="draw-label" role="status">
        {label}
      </p>
      <div className="draw-card">
        <div className={`draw-card-inner${face ? ' flipped' : ''}`}>
          <span className="draw-face draw-back">
            <CardArt kind="boom" />
          </span>
          {face && (
            <span className="draw-face draw-front">
              <CardFace kind={event.card.kind} />
            </span>
          )}
        </div>
      </div>
    </div>
  )
}