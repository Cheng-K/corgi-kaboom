import { applyAction, createGame } from './game'
import type { Card, CardKind, GameState } from './types'

export const seats = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: i, name: `P${i}` }))

export const setup = (n = 2, seed = 7) => createGame(seats(n), seed)

/** Move a card of `kind` to the top of the draw pile. */
export function moveTop(s: GameState, kind: CardKind): void {
  const i = s.deck.findIndex((c) => c.kind === kind)
  if (i < 0) throw new Error(`no ${kind} in deck`)
  s.deck.push(s.deck.splice(i, 1)[0])
}

/** Move a card of `kind` from anywhere into a player's hand. */
export function take(s: GameState, pid: number, kind: CardKind): Card {
  const pools = [s.deck, s.discard, ...s.players.map((p) => p.hand)]
  for (const pool of pools) {
    const i = pool.findIndex((c) => c.kind === kind)
    if (i >= 0) {
      const card = pool.splice(i, 1)[0]
      s.players.find((p) => p.id === pid)!.hand.push(card)
      return card
    }
  }
  throw new Error(`no ${kind} available`)
}

export const handOf = (s: GameState, pid: number) =>
  s.players.find((p) => p.id === pid)!.hand

export const inHand = (s: GameState, pid: number, kind: CardKind) =>
  handOf(s, pid).find((c) => c.kind === kind)!

/** Move every card of `kind` from a hand to the discard. */
export function strip(s: GameState, pid: number, kind: CardKind): void {
  const hand = handOf(s, pid)
  for (const c of [...hand]) {
    if (c.kind === kind) {
      hand.splice(hand.indexOf(c), 1)
      s.discard.push(c)
    }
  }
}

export function emptyHand(s: GameState, pid: number): void {
  const hand = handOf(s, pid)
  s.discard.push(...hand.splice(0))
}

/** Everyone currently awaiting passes on the nope window. */
export function passAll(s: GameState): GameState {
  for (const id of [...s.awaiting]) {
    s = applyAction(s, { type: 'passNope', player: id })
  }
  return s
}
