import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PlayEvent } from '../store/game-store'
import { PLAY_MS, REDUCED_MS, FLIP_MS, PlayFlight } from './PlayFlight'

const play = (overrides: Partial<PlayEvent> = {}): PlayEvent => ({
  id: 1,
  player: 0,
  to: null,
  cards: [{ id: 7, kind: 'nope' }],
  faceDown: false,
  ...overrides,
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('PlayFlight', () => {
  it('flies the played card face-up, then finishes', () => {
    vi.useFakeTimers()
    const onDone = vi.fn()
    render(<PlayFlight event={play()} onDone={onDone} />)

    expect(screen.getByText('Bork!')).toBeTruthy()

    act(() => vi.advanceTimersByTime(PLAY_MS - 1))
    expect(onDone).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(1))
    expect(onDone).toHaveBeenCalledOnce()
  })

  it('shows every card of a combo packet', () => {
    render(
      <PlayFlight
        event={play({
          cards: [
            { id: 1, kind: 'pembroke' },
            { id: 2, kind: 'pembroke' },
            { id: 3, kind: 'pembroke' },
          ],
        })}
        onDone={vi.fn()}
      />,
    )

    expect(screen.getAllByTestId('flight-card')).toHaveLength(3)
    expect(screen.getAllByText('Pembroke')).toHaveLength(3)
  })

  it('never shows the face of a given card', () => {
    render(
      <PlayFlight
        event={play({ to: 1, faceDown: true })}
        onDone={vi.fn()}
      />,
    )

    expect(screen.queryByText('Bork!')).toBeNull()
    expect(screen.getAllByTestId('flight-back')).toHaveLength(1)
  })

  it('flips a stolen card from its victim before flying', () => {
    vi.useFakeTimers()
    const onDone = vi.fn()
    render(
      <PlayFlight
        event={play({ player: 1, to: 0, flip: true })}
        onDone={onDone}
      />,
    )

    expect(screen.getByTestId('play-flight').dataset.flip).toBe('true')
    expect(screen.getAllByTestId('flight-back')).toHaveLength(1)
    expect(screen.getByText('Bork!')).toBeTruthy()

    act(() => vi.advanceTimersByTime(PLAY_MS + FLIP_MS - 1))
    expect(onDone).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(1))
    expect(onDone).toHaveBeenCalledOnce()
  })

  it('drops the flight when motion is reduced', () => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const onDone = vi.fn()
    render(<PlayFlight event={play()} onDone={onDone} />)

    expect(screen.getByTestId('play-flight').dataset.reduced).toBe('true')

    act(() => vi.advanceTimersByTime(REDUCED_MS))
    expect(onDone).toHaveBeenCalledOnce()
  })
})