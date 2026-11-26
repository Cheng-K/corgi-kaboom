import { describe, expect, it } from 'vitest'
import { createGame } from './game'
import type { Card, CardKind } from './types'

const seats = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: i, name: `P${i}` }))

const count = (cards: Card[], kind: CardKind) =>
  cards.filter((c) => c.kind === kind).length

const allCards = (state: ReturnType<typeof createGame>) => [
  ...state.deck,
  ...state.discard,
  ...state.players.flatMap((p) => p.hand),
]

describe('createGame', () => {
  it('deals 7 cards plus one defuse to each player', () => {
    const s = createGame(seats(4), 7)
    for (const p of s.players) {
      expect(p.hand).toHaveLength(8)
      expect(count(p.hand, 'defuse')).toBe(1)
      expect(count(p.hand, 'boom')).toBe(0)
      expect(p.alive).toBe(true)
    }
  })

  it('puts players-1 boom corgis in the deck (4p)', () => {
    const s = createGame(seats(4), 7)
    expect(count(s.deck, 'boom')).toBe(3)
    expect(s.deck).toHaveLength(23)
    expect(count(s.deck, 'defuse')).toBe(2)
  })

  it('3p deck: 30 cards, 2 booms, 3 defuses', () => {
    const s = createGame(seats(3), 7)
    expect(s.deck).toHaveLength(30)
    expect(count(s.deck, 'boom')).toBe(2)
    expect(count(s.deck, 'defuse')).toBe(3)
  })

  it('2p variant: 33 cards, 1 boom, no defuses in deck', () => {
    const s = createGame(seats(2), 7)
    expect(s.deck).toHaveLength(33)
    expect(count(s.deck, 'boom')).toBe(1)
    expect(count(s.deck, 'defuse')).toBe(0)
  })

  it('conserves cards: 56 minus removed booms/defuses', () => {
    expect(allCards(createGame(seats(4), 7))).toHaveLength(55)
    expect(allCards(createGame(seats(3), 7))).toHaveLength(54)
    expect(allCards(createGame(seats(2), 7))).toHaveLength(49)
  })

  it('gives every card a unique id', () => {
    const ids = allCards(createGame(seats(4), 7)).map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('same seed produces an identical deal', () => {
    expect(JSON.stringify(createGame(seats(3), 99))).toBe(
      JSON.stringify(createGame(seats(3), 99)),
    )
  })

  it('different seeds produce different deals', () => {
    expect(JSON.stringify(createGame(seats(3), 1))).not.toBe(
      JSON.stringify(createGame(seats(3), 2)),
    )
  })

  it('starts in play phase, player 0, one turn', () => {
    const s = createGame(seats(3), 7)
    expect(s.phase).toBe('play')
    expect(s.turn).toEqual({ player: 0, left: 1 })
    expect(s.awaiting).toEqual([0])
    expect(s.winner).toBeNull()
  })

  it('rejects tables outside 2-4 players', () => {
    expect(() => createGame(seats(1), 7)).toThrow()
    expect(() => createGame(seats(5), 7)).toThrow()
  })
})
