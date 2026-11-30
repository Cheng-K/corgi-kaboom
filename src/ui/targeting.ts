import { comboOf } from '../engine/game'
import type { Card, GameState } from '../engine/types'

export type TargetAction = 'pair' | 'triple' | 'favor'

export interface Targeting {
  actor: number
  target: number
  action: TargetAction
}

/**
 * Who is using a corgi-targeting card on whom: pairs, triples and Puppy
 * Eyes. Reads the nope window, then keeps a pair alive through the hidden
 * steal pick and Puppy Eyes through the give prompt that follows.
 */
export function targetingInfo(s: GameState): Targeting | null {
  if (s.phase === 'steal') {
    const target = s.stealFrom
    const actor = s.awaiting[0]
    if (target === null || actor === undefined) return null
    return { actor, target, action: 'pair' }
  }
  if (s.phase === 'give') {
    const target = s.awaiting[0]
    if (s.giveTo === null || target === undefined) return null
    return { actor: s.giveTo, target, action: 'favor' }
  }
  if (s.phase !== 'nope' || !s.pending) return null

  const { action } = s.pending
  if (action.target === undefined) return null

  const cards = action.cardIds
    .map((id) => s.discard.find((c) => c.id === id))
    .filter((c): c is Card => Boolean(c))
  if (cards.length === 1 && cards[0].kind === 'favor') {
    return { actor: action.player, target: action.target, action: 'favor' }
  }
  const combo = comboOf(cards)
  if (combo === 'pair' || combo === 'triple') {
    return { actor: action.player, target: action.target, action: combo }
  }
  return null
}