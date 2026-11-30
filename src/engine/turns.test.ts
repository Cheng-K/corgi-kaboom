import { describe, expect, it } from 'vitest'
import { applyAction } from './game'
import { handOf, inHand, moveTop, passAll, setup, take } from './test-helpers'

describe('draw and turn flow', () => {
  it('draw takes the top card and passes the turn', () => {
    let s = setup()
    moveTop(s, 'skip')
    const top = s.deck[s.deck.length - 1]
    const before = handOf(s, 0).length
    s = applyAction(s, { type: 'draw', player: 0 })
    expect(handOf(s, 0)).toHaveLength(before + 1)
    expect(handOf(s, 0)).toContainEqual(top)
    expect(s.turn).toEqual({ player: 1, left: 1 })
    expect(s.phase).toBe('play')
  })

  it('rejects drawing out of turn', () => {
    const s = setup()
    expect(() => applyAction(s, { type: 'draw', player: 1 })).toThrow()
  })

  it('rejects drawing from an empty pile', () => {
    const s = setup()
    s.deck = []
    expect(() => applyAction(s, { type: 'draw', player: 0 })).toThrow()
  })

  it('skip ends the turn without drawing', () => {
    let s = setup()
    const skip = inHand(s, 0, 'skip') ?? take(s, 0, 'skip')
    const deckSize = s.deck.length
    s = applyAction(s, { type: 'play', player: 0, cardIds: [skip.id] })
    expect(s.phase).toBe('nope')
    s = passAll(s)
    expect(s.turn).toEqual({ player: 1, left: 1 })
    expect(s.deck).toHaveLength(deckSize)
    expect(s.discard).toContainEqual(skip)
  })

  it('attack gives the next player two turns', () => {
    let s = setup()
    s.deck = s.deck.filter((c) => c.kind !== 'boom')
    const attack = inHand(s, 0, 'attack') ?? take(s, 0, 'attack')
    s = applyAction(s, { type: 'play', player: 0, cardIds: [attack.id] })
    s = passAll(s)
    expect(s.turn).toEqual({ player: 1, left: 2 })
    s = applyAction(s, { type: 'draw', player: 1 })
    expect(s.turn).toEqual({ player: 1, left: 1 })
    s = applyAction(s, { type: 'draw', player: 1 })
    expect(s.turn).toEqual({ player: 0, left: 1 })
  })

  it('attack stacks: remaining turns carry over plus two', () => {
    let s = setup()
    const a0 = inHand(s, 0, 'attack') ?? take(s, 0, 'attack')
    s = applyAction(s, { type: 'play', player: 0, cardIds: [a0.id] })
    s = passAll(s)
    expect(s.turn).toEqual({ player: 1, left: 2 })
    const a1 = inHand(s, 1, 'attack') ?? take(s, 1, 'attack')
    s = applyAction(s, { type: 'play', player: 1, cardIds: [a1.id] })
    s = passAll(s)
    expect(s.turn).toEqual({ player: 0, left: 3 })
  })

  it('skip consumes only one of multiple turns', () => {
    let s = setup()
    const attack = inHand(s, 0, 'attack') ?? take(s, 0, 'attack')
    s = applyAction(s, { type: 'play', player: 0, cardIds: [attack.id] })
    s = passAll(s)
    const skip = inHand(s, 1, 'skip') ?? take(s, 1, 'skip')
    s = applyAction(s, { type: 'play', player: 1, cardIds: [skip.id] })
    s = passAll(s)
    expect(s.turn).toEqual({ player: 1, left: 1 })
  })

  it('rejects playing a card not in hand', () => {
    const s = setup()
    const foreign = handOf(s, 1)[0]
    expect(() =>
      applyAction(s, { type: 'play', player: 0, cardIds: [foreign.id] }),
    ).toThrow()
  })
})

describe('boom corgi, defuse, elimination', () => {
  it('boom without defuse eliminates the player, hand to discard', () => {
    let s = setup(3)
    const defuse = inHand(s, 0, 'defuse')
    s.discard.push(defuse)
    handOf(s, 0).splice(handOf(s, 0).indexOf(defuse), 1)
    const hand = [...handOf(s, 0)]
    moveTop(s, 'boom')
    const boom = s.deck[s.deck.length - 1]
    s = applyAction(s, { type: 'draw', player: 0 })
    expect(s.players[0].alive).toBe(false)
    expect(handOf(s, 0)).toHaveLength(0)
    expect(s.discard).toContainEqual(boom)
    for (const c of hand) expect(s.discard).toContainEqual(c)
    expect(s.turn.player).toBe(1)
    expect(s.phase).toBe('play')
  })

  it('boom with defuse enters defuse phase, then reinserts the boom', () => {
    let s = setup()
    moveTop(s, 'boom')
    const boom = s.deck[s.deck.length - 1]
    s = applyAction(s, { type: 'draw', player: 0 })
    expect(s.phase).toBe('defuse')
    expect(s.awaiting).toEqual([0])
    expect(handOf(s, 0)).not.toContainEqual(boom)
    expect(s.discard).not.toContainEqual(boom)
    const defuse = inHand(s, 0, 'defuse')
    s = applyAction(s, {
      type: 'defuse',
      player: 0,
      cardId: defuse.id,
      deckIndex: 0,
    })
    expect(s.deck[0]).toEqual(boom)
    expect(s.discard).toContainEqual(defuse)
    expect(s.phase).toBe('play')
    expect(s.turn.player).toBe(1)
  })

  it('rejects a defuse insert index outside the deck', () => {
    let s = setup()
    moveTop(s, 'boom')
    s = applyAction(s, { type: 'draw', player: 0 })
    const defuse = inHand(s, 0, 'defuse')
    expect(() =>
      applyAction(s, {
        type: 'defuse',
        player: 0,
        cardId: defuse.id,
        deckIndex: s.deck.length + 1,
      }),
    ).toThrow()
  })

  it('the last explosion ends the game with a winner', () => {
    let s = setup(2)
    const defuse = inHand(s, 0, 'defuse')
    handOf(s, 0).splice(handOf(s, 0).indexOf(defuse), 1)
    moveTop(s, 'boom')
    s = applyAction(s, { type: 'draw', player: 0 })
    expect(s.phase).toBe('over')
    expect(s.winner).toBe(1)
    expect(s.awaiting).toEqual([])
  })

  it('turn order skips eliminated players', () => {
    let s = setup(3)
    const defuse = inHand(s, 0, 'defuse')
    handOf(s, 0).splice(handOf(s, 0).indexOf(defuse), 1)
    moveTop(s, 'boom')
    s = applyAction(s, { type: 'draw', player: 0 })
    expect(s.turn.player).toBe(1)
    moveTop(s, 'skip')
    s = applyAction(s, { type: 'draw', player: 1 })
    expect(s.turn.player).toBe(2)
  })
})
