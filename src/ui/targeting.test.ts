import { describe, expect, it } from 'vitest'
import { BREEDS, applyAction } from '../engine/game'
import {
  emptyHand,
  passAll,
  setup,
  take,
} from '../engine/test-helpers'
import { targetingInfo } from './targeting'

describe('targetingInfo', () => {
  it('reports a bot pair waiting on a nope window', () => {
    const s = setup(3, 41)
    s.turn = { player: 1, left: 1 }
    s.phase = 'play'
    s.awaiting = [1]
    emptyHand(s, 1)
    const ids = [
      take(s, 1, 'pembroke').id,
      take(s, 1, 'pembroke').id,
    ]

    const next = applyAction(s, {
      type: 'play',
      player: 1,
      cardIds: ids,
      target: 2,
    })

    expect(next.phase).toBe('nope')
    expect(targetingInfo(next)).toEqual({
      actor: 1,
      target: 2,
      action: 'pair',
    })
  })

  it('reports a triple the human played', () => {
    const s = setup(2, 42)
    emptyHand(s, 0)
    const ids = [0, 1, 2].map(() => take(s, 0, 'fluffy').id)

    const next = applyAction(s, {
      type: 'play',
      player: 0,
      cardIds: ids,
      target: 1,
      namedKind: 'fluffy',
    })

    expect(targetingInfo(next)).toEqual({
      actor: 0,
      target: 1,
      action: 'triple',
    })
  })

  it('keeps Puppy Eyes visible through the give prompt', () => {
    const s = setup(2, 43)
    emptyHand(s, 0)
    const favor = take(s, 0, 'favor')

    const next = applyAction(s, {
      type: 'play',
      player: 0,
      cardIds: [favor.id],
      target: 1,
    })
    expect(targetingInfo(next)).toEqual({
      actor: 0,
      target: 1,
      action: 'favor',
    })

    const giving = passAll(next)
    expect(giving.phase).toBe('give')
    expect(targetingInfo(giving)).toEqual({
      actor: 0,
      target: 1,
      action: 'favor',
    })
  })

  it('ignores actions that target no corgi', () => {
    const s = setup(2, 44)
    emptyHand(s, 0)
    const nap = take(s, 0, 'skip')

    const next = applyAction(s, {
      type: 'play',
      player: 0,
      cardIds: [nap.id],
    })

    expect(next.phase).toBe('nope')
    expect(targetingInfo(next)).toBeNull()
  })

  it('ignores a rainbow, which targets a discard card', () => {
    const s = setup(2, 45)
    emptyHand(s, 0)
    const ids = BREEDS.map((breed) => take(s, 0, breed).id)
    s.discard.push({ id: 900, kind: 'defuse' })

    const next = applyAction(s, {
      type: 'play',
      player: 0,
      cardIds: ids,
      discardCardId: 900,
    })

    expect(targetingInfo(next)).toBeNull()
  })

  it('keeps a pair visible through the hidden pick', () => {
    const s = setup(2, 46)
    emptyHand(s, 0)
    const ids = [
      take(s, 0, 'pembroke').id,
      take(s, 0, 'pembroke').id,
    ]
    const next = applyAction(s, {
      type: 'play',
      player: 0,
      cardIds: ids,
      target: 1,
    })

    const resolved = passAll(next)
    expect(resolved.pending).toBeNull()
    expect(resolved.phase).toBe('steal')
    expect(targetingInfo(resolved)).toEqual({
      actor: 0,
      target: 1,
      action: 'pair',
    })

    const chosen = resolved.players[1].hand[0]
    const done = applyAction(resolved, {
      type: 'steal',
      player: 0,
      cardId: chosen.id,
    })
    expect(targetingInfo(done)).toBeNull()
  })
})