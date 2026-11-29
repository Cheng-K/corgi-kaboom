import type { Card, CardKind } from '../engine/types'

export interface HandStack {
  kind: CardKind
  cardIds: number[]
}

/**
 * Repeated cards collapse into one card with a count badge. Stacking breeds
 * keeps the fan short; the combo popup expands a stack into its options.
 */
export function handStacks(cards: Card[]): HandStack[] {
  const stacks: HandStack[] = []
  const byKind = new Map<CardKind, HandStack>()

  for (const card of cards) {
    const existing = byKind.get(card.kind)
    if (existing) {
      existing.cardIds.push(card.id)
      continue
    }
    const stack = { kind: card.kind, cardIds: [card.id] }
    byKind.set(card.kind, stack)
    stacks.push(stack)
  }

  return stacks
}