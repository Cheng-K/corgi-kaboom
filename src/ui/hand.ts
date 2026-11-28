import { BREEDS } from '../engine/game'
import type { Card, CardKind } from '../engine/types'

export interface HandStack {
  kind: CardKind
  cardIds: number[]
}

/**
 * Repeated non-breed cards collapse into one stack with a count badge.
 * Breed cards stay individual so pair/triple/rainbow selection is explicit.
 */
export function handStacks(cards: Card[]): HandStack[] {
  const stacks: HandStack[] = []
  const byKind = new Map<CardKind, HandStack>()

  for (const card of cards) {
    if (BREEDS.includes(card.kind)) {
      stacks.push({ kind: card.kind, cardIds: [card.id] })
      continue
    }
    const existing = byKind.get(card.kind)
    if (existing) {
      existing.cardIds.push(card.id)
    } else {
      const stack = { kind: card.kind, cardIds: [card.id] }
      byKind.set(card.kind, stack)
      stacks.push(stack)
    }
  }

  return stacks
}