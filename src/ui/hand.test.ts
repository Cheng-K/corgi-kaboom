import { describe, expect, it } from 'vitest'
import type { Card, CardKind } from '../engine/types'
import { handStacks } from './hand'

const card = (id: number, kind: CardKind): Card => ({ id, kind })

describe('handStacks', () => {
  it('returns nothing for an empty hand', () => {
    expect(handStacks([])).toEqual([])
  })

  it('stacks repeated action cards in first-seen order', () => {
    const stacks = handStacks([
      card(1, 'skip'),
      card(2, 'skip'),
      card(3, 'shuffle'),
      card(4, 'skip'),
    ])
    expect(stacks).toEqual([
      { kind: 'skip', cardIds: [1, 2, 4] },
      { kind: 'shuffle', cardIds: [3] },
    ])
  })

  it('stacks utility cards too', () => {
    const stacks = handStacks([
      card(1, 'defuse'),
      card(2, 'defuse'),
      card(3, 'nope'),
      card(4, 'nope'),
    ])
    expect(stacks).toHaveLength(2)
    expect(stacks[0]).toEqual({ kind: 'defuse', cardIds: [1, 2] })
    expect(stacks[1]).toEqual({ kind: 'nope', cardIds: [3, 4] })
  })

  it('keeps every breed card separate for combos', () => {
    const stacks = handStacks([
      card(1, 'pembroke'),
      card(2, 'pembroke'),
      card(3, 'tricolor'),
    ])
    expect(stacks).toEqual([
      { kind: 'pembroke', cardIds: [1] },
      { kind: 'pembroke', cardIds: [2] },
      { kind: 'tricolor', cardIds: [3] },
    ])
  })
})