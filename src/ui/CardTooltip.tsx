import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CARD_TEXT, cardName } from '../engine/cards'
import type { CardKind } from '../engine/types'
import { tooltipPosition } from './tooltip'
import type { AnchorRect, TooltipPlacement } from './tooltip'

export function CardTooltip({
  kind,
  anchor,
  id = 'card-tooltip',
}: {
  kind: CardKind
  anchor: AnchorRect
  id?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<TooltipPlacement | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setPosition(
      tooltipPosition(
        anchor,
        { width: el.offsetWidth, height: el.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
      ),
    )
  }, [anchor, kind])

  return createPortal(
    <div
      ref={ref}
      id={id}
      role="tooltip"
      className="card-tooltip"
      data-placement={position?.placement}
      style={{
        top: position?.top ?? 0,
        left: position?.left ?? 0,
        visibility: position ? 'visible' : 'hidden',
      }}
    >
      <strong>{cardName(kind)}</strong>
      <span>{CARD_TEXT[kind]}</span>
    </div>,
    document.body,
  )
}