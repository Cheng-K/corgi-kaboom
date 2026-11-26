import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyAction } from '../engine/game'
import {
  inHand,
  moveTop,
  setup,
  strip,
  take,
} from '../engine/test-helpers'
import type { GameState } from '../engine/types'
import { useGameStore } from '../store/game-store'
import App from './App'

function show(state: GameState) {
  useGameStore.setState({ state, log: [] })
  render(<App />)
}

beforeEach(() => useGameStore.getState().reset())
afterEach(() => {
  vi.useRealTimers()
  useGameStore.getState().reset()
})

describe('Corgi Kaboom game screen', () => {
  it('starts a game with the chosen table size', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: '3 bots' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))

    expect(useGameStore.getState().state!.players).toHaveLength(4)
    expect(screen.getByText('Your turn')).toBeTruthy()
    expect(screen.getByText('Biscuit')).toBeTruthy()
    expect(screen.getByText('Mochi')).toBeTruthy()
    expect(screen.getByText('Waffles')).toBeTruthy()
  })

  it('draws a card and passes the turn', () => {
    const s = setup(2, 11)
    moveTop(s, 'skip')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: 'Draw a card' }))

    expect(useGameStore.getState().state!.players[0].hand).toHaveLength(9)
    expect(screen.getByText(/P1's turn/)).toBeTruthy()
  })

  it('shows the game over screen when you explode without a Treat', () => {
    const s = setup(2, 12)
    moveTop(s, 'boom')
    strip(s, 0, 'defuse')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: 'Draw a card' }))

    expect(screen.getByText(/You drew a Boom Corgi and exploded/)).toBeTruthy()
    expect(screen.getByText(/P1 wins/)).toBeTruthy()
  })

  it('asks where to hide the Boom Corgi when you have a Treat', () => {
    const s = setup(2, 13)
    moveTop(s, 'boom')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: 'Draw a card' }))
    expect(screen.getByText(/Hide the Boom Corgi/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Top' }))

    const next = useGameStore.getState().state!
    expect(next.deck.at(-1)!.kind).toBe('boom')
    expect(next.exploding).toBeNull()
  })

  it('offers the human a Bork! when a bot plays a card', () => {
    const s = setup(2, 3)
    s.turn = { player: 1, left: 1 }
    s.phase = 'play'
    s.awaiting = [1]
    take(s, 1, 'skip')
    take(s, 0, 'nope')
    const nap = inHand(s, 1, 'skip')
    const noped = applyAction(s, {
      type: 'play',
      player: 1,
      cardIds: [nap.id],
    })
    show(noped)

    fireEvent.click(screen.getByRole('button', { name: /Bork! it/ }))

    const next = useGameStore.getState().state!
    expect(next.pending!.nopes).toBe(1)
    expect(screen.queryByRole('button', { name: /Bork! it/ })).toBeNull()
  })

  it('asks for a counter when a bot Borks your card', () => {
    let s = setup(2, 4)
    take(s, 0, 'skip')
    take(s, 1, 'nope')
    const nap = inHand(s, 0, 'skip')
    s = applyAction(s, { type: 'play', player: 0, cardIds: [nap.id] })
    const nope = inHand(s, 1, 'nope')
    s = applyAction(s, { type: 'nope', player: 1, cardId: nope.id })
    show(s)

    expect(screen.getByText(/Your Nap was Bork!ed/)).toBeTruthy()
  })

  it('guides a pair play from cards to target', () => {
    const s = setup(2, 21)
    take(s, 0, 'pembroke')
    take(s, 0, 'pembroke')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: 'Pair of Pembroke' }))
    fireEvent.click(screen.getByRole('button', { name: 'P1' }))

    expect(useGameStore.getState().log.at(-1)).toBe('You played a pair')
  })

  it('lets you give a card when a bot plays Puppy Eyes', () => {
    const s = setup(2, 31)
    s.phase = 'give'
    s.giveTo = 1
    s.awaiting = [0]
    s.turn = { player: 1, left: 1 }
    const before = s.players[1].hand.length
    show(s)

    fireEvent.click(screen.getAllByRole('button', { name: /^Give / })[0])

    expect(useGameStore.getState().state!.players[1].hand).toHaveLength(
      before + 1,
    )
  })

  it('shows and dismisses the Sniff peek', () => {
    const s = setup(2, 41)
    s.peek = { player: 0, cards: s.deck.slice(-3) }
    show(s)

    expect(screen.getByText(/top three cards/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))
    expect(screen.queryByText(/top three cards/)).toBeNull()
  })

  it('lets a bot take its turn after a delay', () => {
    vi.useFakeTimers()
    const s = setup(2, 51)
    s.turn = { player: 1, left: 1 }
    s.phase = 'play'
    s.awaiting = [1]
    for (const breed of [
      'pembroke',
      'cardigan',
      'fluffy',
      'sable',
      'tricolor',
    ] as const) {
      strip(s, 1, breed)
    }
    moveTop(s, 'skip')
    show(s)

    act(() => vi.advanceTimersByTime(700))

    expect(useGameStore.getState().state!.turn.player).toBe(0)
    expect(useGameStore.getState().log.at(-1)).toBe('P1 drew a card')
  })
})