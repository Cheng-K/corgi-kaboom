export interface AnchorRect {
  top: number
  bottom: number
  left: number
  width: number
}

export interface Box {
  width: number
  height: number
}

export interface TooltipPlacement {
  top: number
  left: number
  placement: 'above' | 'below'
}

export function tooltipPosition(
  anchor: AnchorRect,
  size: Box,
  viewport: Box,
  gap = 8,
): TooltipPlacement {
  const centred = anchor.left + anchor.width / 2 - size.width / 2
  const left = Math.max(
    8,
    Math.min(centred, viewport.width - size.width - 8),
  )
  const above = anchor.top - size.height - gap
  if (above >= 8) return { top: above, left, placement: 'above' }
  return {
    top: Math.min(anchor.bottom + gap, viewport.height - size.height - 8),
    left,
    placement: 'below',
  }
}