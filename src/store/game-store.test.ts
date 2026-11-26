import { beforeEach, describe, expect, it } from 'vitest'
import { applyAction } from '../engine/game'
import { inHand, setup, take } from '../engine/test-helpers'
import type { GameState } from '../engine/types'
import { HUMAN, useGameStore } from './game-store'

/** A two-player game where P1 has played Nap and only P0 can nope. */
function nopeWindowForHuman(): GameState {
  const s = setup(2, 3)
  s.turn = { player: 1, left: 1 }
  s.phase = 'play'
  s.awaiting = [1]
  take(s, 1, 'skip')
  take(s, 0, 'nope')
  const nap = inHand(s, 1, 'skip')
  return applyAction(s, { type: 'play', player: 1, cardIds: [nap.id] })
}

function botTurn(): GameState {
  const s = setup(2, 5)
  s.turn = { player: 1, left: 2 }
  s.phase = 'play'
  s.awaiting = [1]
  take(s, 1, 'skip')
  return s
}

beforeEach(() => useGameStore.getState().reset())

describe('game store', () => {
  it('starts a game with the human plus the requested bots', () => {
    useGameStore.getState().start(2, 7)
    const s = useGameStore.getState().state!
    expect(s.players).toHaveLength(3)
    expect(s.players[0]).toMatchObject({ id: HUMAN, name: 'You' })
    expect(s.players.map((p) => p.name)).toEqual([
      'You',
      'Biscuit',
      'Mochi',
    ])
    expect(useGameStore.getState().log.length).toBeGreaterThan(0)
  })

  it('does not let bots act while the human has a nope window', () => {
    const s = nopeWindowForHuman()
    useGameStore.setState({ state: s, log: [] })

    useGameStore.getState().botStep()

    expect(useGameStore.getState().state).toBe(s)
    expect(useGameStore.getState().log).toEqual([])
  })

  it('advances one bot action and logs it', () => {
    useGameStore.setState({ state: botTurn(), log: [] })

    useGameStore.getState().botStep()

    const { state, log } = useGameStore.getState()
    expect(state!.phase).toBe('nope')
    expect(state!.awaiting).toEqual([HUMAN])
    expect(log.at(-1)).toBe('P1 played Nap')
  })

  it('logs a human action and passes the turn on', () => {
    const s = setup(2, 9)
    take(s, 0, 'skip')
    useGameStore.setState({ state: s, log: [] })
    const nap = inHand(s, 0, 'skip')

    useGameStore
      .getState()
      .act({ type: 'play', player: HUMAN, cardIds: [nap.id] })

    const { state, log } = useGameStore.getState()
    expect(log.at(-1)).toBe('You played Nap')
    expect(state!.awaiting).toEqual([1])
  })
})