import { describe, expect, it } from 'vitest'
import { applyAction } from './game'
import {
  emptyHand,
  handOf,
  inHand,
  passAll,
  setup,
  strip,
  take,
} from './test-helpers'
import type { CardKind, GameState } from './types'

const BREEDS: CardKind[] = [
  'pembroke',
  'cardigan',
  'fluffy',
  'sable',
  'tricolor',
]

function collect(s: GameState, pid: number, kind: CardKind, n: number) {
  for (let i = 0; i < n; i++) take(s, pid, kind)
}

const play = (s: GameState, player: number, cardIds: number[], extra = {}) =>
  applyAction(s, { type: 'play', player, cardIds, ...extra })

describe('nope chains', () => {
  it('a single nope cancels the action', () => {
    let s = setup()
    const skip = inHand(s, 0, 'skip') ?? take(s, 0, 'skip')
    s = play(s, 0, [skip.id])
    const nope = inHand(s, 1, 'nope') ?? take(s, 1, 'nope')
    s = applyAction(s, { type: 'nope', player: 1, cardId: nope.id })
    // The noper has acted; only the other players may still respond.
    expect(s.awaiting).toEqual([0])
    s = passAll(s)
    expect(s.turn).toEqual({ player: 0, left: 1 })
    expect(s.phase).toBe('play')
    expect(s.discard).toContainEqual(skip)
  })

  it('two nopes resolve the original action', () => {
    let s = setup()
    const skip = inHand(s, 0, 'skip') ?? take(s, 0, 'skip')
    s = play(s, 0, [skip.id])
    const n1 = inHand(s, 1, 'nope') ?? take(s, 1, 'nope')
    s = applyAction(s, { type: 'nope', player: 1, cardId: n1.id })
    const n0 = inHand(s, 0, 'nope') ?? take(s, 0, 'nope')
    s = applyAction(s, { type: 'nope', player: 0, cardId: n0.id })
    s = passAll(s)
    expect(s.turn).toEqual({ player: 1, left: 1 })
  })

  it('rejects nope outside a nope window', () => {
    const s = setup()
    const nope = inHand(s, 0, 'nope') ?? take(s, 0, 'nope')
    expect(() =>
      applyAction(s, { type: 'nope', player: 0, cardId: nope.id }),
    ).toThrow()
  })

  it('rejects nope without the card in hand', () => {
    let s = setup()
    const skip = inHand(s, 0, 'skip') ?? take(s, 0, 'skip')
    s = play(s, 0, [skip.id])
    expect(() =>
      applyAction(s, { type: 'nope', player: 1, cardId: 99999 }),
    ).toThrow()
  })
})

describe('future, shuffle, favor', () => {
  it('future peeks at the top three cards in draw order', () => {
    let s = setup()
    const future = inHand(s, 0, 'future') ?? take(s, 0, 'future')
    const top3 = s.deck.slice(-3).reverse()
    s = play(s, 0, [future.id])
    s = passAll(s)
    expect(s.peek).toEqual({ player: 0, cards: top3 })
    expect(s.turn.player).toBe(0)
    s = applyAction(s, { type: 'draw', player: 0 })
    expect(s.peek).toBeNull()
  })

  it('shuffle preserves the deck but changes the order', () => {
    let s = setup()
    const shuffle = inHand(s, 0, 'shuffle') ?? take(s, 0, 'shuffle')
    const before = [...s.deck]
    s = play(s, 0, [shuffle.id])
    s = passAll(s)
    expect(s.deck.map((c) => c.id).sort()).toEqual(
      before.map((c) => c.id).sort(),
    )
    expect(s.deck).not.toEqual(before)
    expect(s.turn.player).toBe(0)
  })

  it('favor forces the target to give a card of their choice', () => {
    let s = setup()
    const favor = inHand(s, 0, 'favor') ?? take(s, 0, 'favor')
    s = play(s, 0, [favor.id], { target: 1 })
    s = passAll(s)
    expect(s.phase).toBe('give')
    expect(s.awaiting).toEqual([1])
    const card = handOf(s, 1)[0]
    s = applyAction(s, { type: 'give', player: 1, cardId: card.id })
    expect(handOf(s, 0)).toContainEqual(card)
    expect(handOf(s, 1)).not.toContainEqual(card)
    expect(s.phase).toBe('play')
    expect(s.turn.player).toBe(0)
  })

  it('favor on an empty hand resolves without a give phase', () => {
    let s = setup()
    emptyHand(s, 1)
    const favor = inHand(s, 0, 'favor') ?? take(s, 0, 'favor')
    s = play(s, 0, [favor.id], { target: 1 })
    s = passAll(s)
    expect(s.phase).toBe('play')
    expect(s.turn.player).toBe(0)
  })

  it('rejects favor without a valid target', () => {
    let s = setup()
    const favor = inHand(s, 0, 'favor') ?? take(s, 0, 'favor')
    expect(() => play(s, 0, [favor.id])).toThrow()
    expect(() => play(s, 0, [favor.id], { target: 0 })).toThrow()
  })

  it('rejects give from the wrong player', () => {
    let s = setup()
    const favor = inHand(s, 0, 'favor') ?? take(s, 0, 'favor')
    s = play(s, 0, [favor.id], { target: 1 })
    s = passAll(s)
    expect(() =>
      applyAction(s, {
        type: 'give',
        player: 0,
        cardId: handOf(s, 0)[0].id,
      }),
    ).toThrow()
  })
})

describe('combos', () => {
  it('pair opens a hidden pick from the target', () => {
    let s = setup()
    strip(s, 0, 'pembroke')
    collect(s, 0, 'pembroke', 2)
    const pair = handOf(s, 0).filter((c) => c.kind === 'pembroke')
    const before0 = handOf(s, 0).length
    const before1 = handOf(s, 1).length
    s = play(s, 0, pair.map((c) => c.id), { target: 1 })
    s = passAll(s)
    expect(s.phase).toBe('steal')
    expect(s.stealFrom).toBe(1)
    expect(s.awaiting).toEqual([0])
    expect(handOf(s, 0)).toHaveLength(before0 - 2)
    expect(handOf(s, 1)).toHaveLength(before1)
  })

  it('steal takes the card the human picked', () => {
    let s = setup()
    strip(s, 0, 'pembroke')
    collect(s, 0, 'pembroke', 2)
    const pair = handOf(s, 0).filter((c) => c.kind === 'pembroke')
    s = play(s, 0, pair.map((c) => c.id), { target: 1 })
    s = passAll(s)
    const chosen = handOf(s, 1)[2]
    s = applyAction(s, { type: 'steal', player: 0, cardId: chosen.id })
    expect(handOf(s, 0)).toContainEqual(chosen)
    expect(handOf(s, 1)).not.toContainEqual(chosen)
    expect(s.phase).toBe('play')
    expect(s.stealFrom).toBeNull()
    expect(s.turn.player).toBe(0)
  })

  it('rejects a steal when no pair is pending', () => {
    const s = setup()
    expect(() =>
      applyAction(s, {
        type: 'steal',
        player: 0,
        cardId: handOf(s, 1)[0].id,
      }),
    ).toThrow()
  })

  it('triple takes the named card when the target has it', () => {
    let s = setup()
    const nope = inHand(s, 1, 'nope') ?? take(s, 1, 'nope')
    strip(s, 0, 'cardigan')
    collect(s, 0, 'cardigan', 3)
    const triple = handOf(s, 0).filter((c) => c.kind === 'cardigan')
    s = play(s, 0, triple.map((c) => c.id), {
      target: 1,
      namedKind: 'nope',
    })
    s = passAll(s)
    expect(handOf(s, 0)).toContainEqual(nope)
    expect(handOf(s, 1)).not.toContainEqual(nope)
  })

  it('triple takes nothing when the named card is absent', () => {
    let s = setup()
    strip(s, 1, 'nope')
    strip(s, 0, 'fluffy')
    collect(s, 0, 'fluffy', 3)
    const triple = handOf(s, 0).filter((c) => c.kind === 'fluffy')
    const before1 = handOf(s, 1).length
    s = play(s, 0, triple.map((c) => c.id), {
      target: 1,
      namedKind: 'nope',
    })
    s = passAll(s)
    expect(handOf(s, 1)).toHaveLength(before1)
    expect(s.phase).toBe('play')
  })

  it('rainbow takes a chosen card from the discard', () => {
    let s = setup()
    const defuse = inHand(s, 1, 'defuse')
    handOf(s, 1).splice(handOf(s, 1).indexOf(defuse), 1)
    s.discard.push(defuse)
    for (const b of BREEDS) strip(s, 0, b)
    for (const b of BREEDS) take(s, 0, b)
    const five = handOf(s, 0).filter((c) => BREEDS.includes(c.kind))
    s = play(s, 0, five.map((c) => c.id), { discardCardId: defuse.id })
    s = passAll(s)
    expect(handOf(s, 0)).toContainEqual(defuse)
    expect(s.discard).not.toContainEqual(defuse)
  })

  it('pair on an empty target hand steals nothing', () => {
    let s = setup()
    emptyHand(s, 1)
    strip(s, 0, 'sable')
    collect(s, 0, 'sable', 2)
    const pair = handOf(s, 0).filter((c) => c.kind === 'sable')
    s = play(s, 0, pair.map((c) => c.id), { target: 1 })
    s = passAll(s)
    expect(handOf(s, 1)).toHaveLength(0)
    expect(s.phase).toBe('play')
  })

  it('rejects invalid combos', () => {
    let s = setup()
    take(s, 0, 'pembroke')
    take(s, 0, 'cardigan')
    const mixed = handOf(s, 0).filter(
      (c) => c.kind === 'pembroke' || c.kind === 'cardigan',
    )
    expect(() => play(s, 0, mixed.map((c) => c.id), { target: 1 })).toThrow()
    const single = handOf(s, 0).find((c) => c.kind === 'pembroke')!
    expect(() => play(s, 0, [single.id])).toThrow()
  })
})
