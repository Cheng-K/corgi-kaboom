import { BREEDS, nextAlive } from './game'
import type { Action, Card, CardKind, GameState } from './types'

/** Least valuable first: bots give away breeds, keep defuses and nopes. */
const GIVE_ORDER: CardKind[] = [
  ...BREEDS,
  'shuffle',
  'future',
  'favor',
  'skip',
  'attack',
  'nope',
  'defuse',
]

const find = (hand: Card[], kind: CardKind) =>
  hand.find((c) => c.kind === kind)

export function chooseBotAction(s: GameState, playerId: number): Action {
  const hand = s.players.find((p) => p.id === playerId)!.hand
  switch (s.phase) {
    case 'defuse': {
      const defuse = find(hand, 'defuse')!
      return {
        type: 'defuse',
        player: playerId,
        cardId: defuse.id,
        deckIndex: (s.rng >>> 0) % (s.deck.length + 1),
      }
    }
    case 'give': {
      const kind = GIVE_ORDER.find((k) => hand.some((c) => c.kind === k))!
      return { type: 'give', player: playerId, cardId: find(hand, kind)!.id }
    }
    case 'steal': {
      const victim = s.players.find((p) => p.id === s.stealFrom)!
      const card =
        victim.hand[(s.rng >>> 0) % victim.hand.length]
      return { type: 'steal', player: playerId, cardId: card.id }
    }
    case 'nope': {
      const pending = s.pending!.action
      const kind = s.discard.find((c) => c.id === pending.cardIds[0])!.kind
      const harmed =
        pending.target === playerId ||
        (kind === 'attack' && nextAlive(s, s.turn.player) === playerId)
      const nope = find(hand, 'nope')
      if (harmed && nope) {
        return { type: 'nope', player: playerId, cardId: nope.id }
      }
      return { type: 'passNope', player: playerId }
    }
    case 'play': {
      if (s.turn.left > 1) {
        const skip = find(hand, 'skip')
        if (skip) return { type: 'play', player: playerId, cardIds: [skip.id] }
        const attack = find(hand, 'attack')
        if (attack) {
          return { type: 'play', player: playerId, cardIds: [attack.id] }
        }
      }
      const victims = s.players.filter(
        (q) => q.alive && q.id !== playerId && q.hand.length > 0,
      )
      const rainbow = BREEDS.map((b) => find(hand, b))
      if (rainbow.every((c) => c !== undefined)) {
        const prize = find(s.discard, 'defuse') ?? find(s.discard, 'nope')
        if (prize) {
          return {
            type: 'play',
            player: playerId,
            cardIds: rainbow.map((c) => c!.id),
            discardCardId: prize.id,
          }
        }
      }
      for (const b of BREEDS) {
        const cards = hand.filter((c) => c.kind === b)
        if (cards.length >= 3 && victims.length > 0) {
          return {
            type: 'play',
            player: playerId,
            cardIds: cards.slice(0, 3).map((c) => c.id),
            target: victims[0].id,
            namedKind: b,
          }
        }
      }
      for (const b of BREEDS) {
        const cards = hand.filter((c) => c.kind === b)
        if (cards.length >= 2 && victims.length > 0) {
          return {
            type: 'play',
            player: playerId,
            cardIds: cards.slice(0, 2).map((c) => c.id),
            target: victims[0].id,
          }
        }
      }
      return { type: 'draw', player: playerId }
    }
    default:
      throw new Error(`bot cannot act in phase ${s.phase}`)
  }
}
