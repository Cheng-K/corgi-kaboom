import { act, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DrawEvent } from '../store/game-store'
import { DrawReveal } from './DrawReveal'

const draw = (overrides: Partial<DrawEvent> = {}): DrawEvent => ({
  id: 1,
  player: 0,
  card: { id: 9, kind: 'skip' },
  reveal: true,
  ...overrides,
})

afterEach(() => vi.useRealTimers())

describe('DrawReveal', () => {
  it('reveals your card after the suspense, then finishes', () => {
    vi.useFakeTimers()
    const onDone = vi.fn()
    render(<DrawReveal event={draw()} playerName="You" onDone={onDone} />)

    const stage = screen.getByTestId('draw-stage')
    expect(within(stage).queryByText('Nap')).toBeNull()

    act(() => vi.advanceTimersByTime(1100))
    expect(within(stage).getByText('Nap')).toBeTruthy()

    act(() => vi.advanceTimersByTime(1300))
    expect(onDone).toHaveBeenCalledOnce()
  })

  it('never renders a bot non-Boom card face', () => {
    vi.useFakeTimers()
    const onDone = vi.fn()
    render(
      <DrawReveal
        event={draw({ player: 1, reveal: false })}
        playerName="Biscuit"
        onDone={onDone}
      />,
    )

    const stage = screen.getByTestId('draw-stage')
    expect(screen.getByText(/Biscuit drew a card/)).toBeTruthy()

    act(() => vi.advanceTimersByTime(1400))
    expect(within(stage).queryByText('Nap')).toBeNull()
    expect(onDone).toHaveBeenCalledOnce()
  })

  it('holds the Boom announcement until the card flips', () => {
    vi.useFakeTimers()
    const onDone = vi.fn()
    render(
      <DrawReveal
        event={draw({
          player: 1,
          reveal: true,
          card: { id: 10, kind: 'boom' },
        })}
        playerName="Biscuit"
        onDone={onDone}
      />,
    )

    const stage = screen.getByTestId('draw-stage')
    expect(within(stage).queryByText('Boom Corgi!')).toBeNull()
    expect(stage.dataset.boom).toBe('false')
    expect(screen.getByText(/Biscuit drew a card/)).toBeTruthy()

    act(() => vi.advanceTimersByTime(1100))

    expect(within(stage).getByText('Boom Corgi!')).toBeTruthy()
    expect(stage.dataset.boom).toBe('true')
  })
})