import { beforeEach, describe, expect, it } from 'vitest'
import { applyAction } from '../engine/game'
import {
  emptyHand,
  inHand,
  moveTop,
  setup,
  strip,
  take,
} from '../engine/test-helpers'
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

describe('draw queue', () => {
  it('queues your drawn card face-up', () => {
    const s = setup(2, 5)
    moveTop(s, 'skip')
    const top = s.deck.at(-1)!
    useGameStore.setState({ state: s, log: [], draws: [] })

    useGameStore.getState().act({ type: 'draw', player: HUMAN })

    const { draws, state } = useGameStore.getState()
    expect(draws).toHaveLength(1)
    expect(draws[0]).toMatchObject({
      player: HUMAN,
      reveal: true,
      card: { id: top.id, kind: 'skip' },
    })
    expect(state!.players[0].hand.some((c) => c.id === top.id)).toBe(true)
    expect(draws[0].before?.players[0].hand.some((c) => c.id === top.id))
      .toBe(false)
    expect(draws[0].before?.deck.at(-1)?.id).toBe(top.id)
  })

  it('keeps a non-Boom bot draw hidden', () => {
    const s = setup(2, 6)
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
    const top = s.deck.at(-1)!
    useGameStore.setState({ state: s, log: [], draws: [] })

    useGameStore.getState().botStep()

    const { draws, state } = useGameStore.getState()
    expect(draws).toHaveLength(1)
    expect(draws[0]).toMatchObject({
      player: 1,
      reveal: false,
      card: { id: top.id, kind: 'skip' },
    })
    expect(state!.awaiting).toEqual([HUMAN])
  })

  it('reveals a Boom Corgi drawn by a bot', () => {
    const s = setup(2, 7)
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
    moveTop(s, 'boom')
    useGameStore.setState({ state: s, log: [], draws: [] })

    useGameStore.getState().botStep()

    const { draws, state } = useGameStore.getState()
    expect(draws[0]).toMatchObject({ player: 1, reveal: true })
    expect(draws[0].card.kind).toBe('boom')
    expect(state!.phase).toBe('defuse')
  })

  it('blocks actions until the draw is dismissed', () => {
    const s = setup(2, 8)
    moveTop(s, 'skip')
    useGameStore.setState({ state: s, log: [], draws: [] })
    useGameStore.getState().act({ type: 'draw', player: HUMAN })
    const drawn = useGameStore.getState().state

    useGameStore.getState().act({ type: 'draw', player: HUMAN })
    useGameStore.getState().botStep()

    expect(useGameStore.getState().state).toBe(drawn)
    expect(useGameStore.getState().draws).toHaveLength(1)

    useGameStore.getState().shiftDraw()
    expect(useGameStore.getState().draws).toEqual([])
  })
})

describe('play queue', () => {
  it('queues your played card face-up from the state before it', () => {
    const s = setup(2, 91)
    strip(s, 0, 'skip')
    const nap = take(s, 0, 'skip')
    useGameStore.setState({ state: s, log: [], draws: [], plays: [] })

    useGameStore
      .getState()
      .act({ type: 'play', player: HUMAN, cardIds: [nap.id] })

    const { plays, state } = useGameStore.getState()
    expect(plays).toHaveLength(1)
    expect(plays[0]).toMatchObject({
      player: HUMAN,
      to: null,
      faceDown: false,
      cards: [{ id: nap.id, kind: 'skip' }],
    })
    expect(
      plays[0].before?.players[0].hand.some((c) => c.id === nap.id),
    ).toBe(true)
    expect(state!.discard.some((c) => c.id === nap.id)).toBe(true)
  })

  it('queues a Bork! from whoever played it', () => {
    const s = nopeWindowForHuman()
    const bork = inHand(s, 0, 'nope')
    useGameStore.setState({ state: s, log: [], draws: [], plays: [] })

    useGameStore.getState().act({ type: 'nope', player: HUMAN, cardId: bork.id })

    expect(useGameStore.getState().plays[0]).toMatchObject({
      player: HUMAN,
      to: null,
      faceDown: false,
      cards: [{ id: bork.id, kind: 'nope' }],
    })
  })

  it('queues a Treat played to hide a Boom Corgi', () => {
    const s = setup(2, 92)
    const treat = take(s, 0, 'defuse')
    s.phase = 'defuse'
    s.awaiting = [HUMAN]
    s.exploding = { id: 999, kind: 'boom' }
    useGameStore.setState({ state: s, log: [], draws: [], plays: [] })

    useGameStore.getState().act({
      type: 'defuse',
      player: HUMAN,
      cardId: treat.id,
      deckIndex: 0,
    })

    expect(useGameStore.getState().plays[0]).toMatchObject({
      player: HUMAN,
      to: null,
      faceDown: false,
      cards: [{ id: treat.id, kind: 'defuse' }],
    })
  })

  it('queues a Give face-down for its receiver', () => {
    const s = setup(2, 93)
    const nap = take(s, 0, 'skip')
    s.phase = 'give'
    s.giveTo = 1
    s.awaiting = [HUMAN]
    useGameStore.setState({ state: s, log: [], draws: [], plays: [] })

    useGameStore.getState().act({ type: 'give', player: HUMAN, cardId: nap.id })

    expect(useGameStore.getState().plays[0]).toMatchObject({
      player: HUMAN,
      to: 1,
      faceDown: true,
      cards: [{ id: nap.id, kind: 'skip' }],
    })
  })

  it('queues a stolen card face-up from the victim to the thief', () => {
    const s = setup(2, 97)
    const stolen = s.players[1].hand[0]
    s.phase = 'steal'
    s.stealFrom = 1
    s.awaiting = [HUMAN]
    useGameStore.setState({ state: s, log: [], draws: [], plays: [] })

    useGameStore
      .getState()
      .act({ type: 'steal', player: HUMAN, cardId: stolen.id })

    expect(useGameStore.getState().plays[0]).toMatchObject({
      player: 1,
      to: HUMAN,
      faceDown: false,
      flip: true,
      cards: [{ id: stolen.id, kind: stolen.kind }],
    })
  })

  it('blocks actions and bots while a play is queued', () => {
    const s = setup(2, 94)
    strip(s, 0, 'skip')
    const nap = take(s, 0, 'skip')
    useGameStore.setState({ state: s, log: [], draws: [], plays: [] })

    useGameStore
      .getState()
      .act({ type: 'play', player: HUMAN, cardIds: [nap.id] })
    const played = useGameStore.getState().state

    useGameStore.getState().act({ type: 'draw', player: HUMAN })
    useGameStore.getState().botStep()

    expect(useGameStore.getState().state).toBe(played)
    expect(useGameStore.getState().plays).toHaveLength(1)

    useGameStore.getState().shiftPlay()
    expect(useGameStore.getState().plays).toEqual([])
  })
})

describe('nope window batching', () => {
  it('clears every bot pass in one step', () => {
    const s = setup(3, 95)
    strip(s, 0, 'future')
    const future = take(s, 0, 'future')
    const nope = applyAction(s, {
      type: 'play',
      player: HUMAN,
      cardIds: [future.id],
    })
    useGameStore.setState({ state: nope, log: [], draws: [], plays: [] })

    useGameStore.getState().botStep()

    const { state } = useGameStore.getState()
    expect(state!.phase).toBe('play')
    expect(state!.peek?.player).toBe(HUMAN)
    expect(state!.awaiting).toEqual([HUMAN])
  })

  it('stops batching when a bot answers with Bork!', () => {
    const s = setup(3, 96)
    s.turn = { player: HUMAN, left: 1 }
    s.awaiting = [HUMAN]
    emptyHand(s, 0)
    const pair = [
      take(s, 0, 'pembroke').id,
      take(s, 0, 'pembroke').id,
    ]
    take(s, 2, 'nope')
    const nope = applyAction(s, {
      type: 'play',
      player: HUMAN,
      cardIds: pair,
      target: 2,
    })
    useGameStore.setState({ state: nope, log: [], draws: [], plays: [] })

    useGameStore.getState().botStep()

    const { state, plays } = useGameStore.getState()
    expect(state!.pending!.nopes).toBe(1)
    expect(state!.awaiting).toEqual([0, 1])
    expect(plays).toHaveLength(1)
    expect(plays[0]).toMatchObject({ player: 2, faceDown: false })
    expect(plays[0].cards[0].kind).toBe('nope')
  })
})