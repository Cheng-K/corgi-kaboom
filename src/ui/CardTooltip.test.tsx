import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CardTooltip } from './CardTooltip'
import { tooltipPosition } from './tooltip'

const anchor = (
  left: number,
  top: number,
  width = 92,
  height = 126,
) => ({ left, top, width, height, bottom: top + height })

describe('tooltipPosition', () => {
  it('centres the tooltip above the card', () => {
    const pos = tooltipPosition(
      anchor(400, 600),
      { width: 200, height: 70 },
      { width: 1000, height: 800 },
    )
    expect(pos).toEqual({ top: 522, left: 346, placement: 'above' })
  })

  it('clamps to the viewport edges', () => {
    const pos = tooltipPosition(
      anchor(950, 600),
      { width: 200, height: 70 },
      { width: 1000, height: 800 },
    )
    expect(pos.left).toBe(792)
  })

  it('flips below when there is no room above', () => {
    const pos = tooltipPosition(
      anchor(300, 10),
      { width: 200, height: 70 },
      { width: 1000, height: 800 },
    )
    expect(pos.placement).toBe('below')
    expect(pos.top).toBe(144)
  })
})

describe('CardTooltip', () => {
  it('shows the card name and its guide text', () => {
    render(<CardTooltip kind="skip" anchor={anchor(400, 600)} />)
    const tip = screen.getByRole('tooltip')
    expect(tip.textContent).toContain('Nap')
    expect(tip.textContent).toMatch(/End your turn without drawing/)
  })
})