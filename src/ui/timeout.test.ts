import { describe, expect, it } from 'vitest'
import { applyAction } from '../engine/game'
import {
  inHand,
  moveTop,
  setup,
  take,
} from '../engine/test-helpers'
import type { GameState } from '../engine/types'
import {
  PROMPT_TIMEOUT_MS,
  promptKey,
  timedPrompt,
  timeoutAction,
} from './timeout'

function nopeWindow(): GameState {
  const s = setup(2, 3)
  s.turn = { player: 1, left: 1 }
  s.phase = 'play'
  s.awaiting = [1]
  take(s, 1, 'skip')
  take(s, 0, 'nope')
  const nap = inHand(s, 1, 'skip')
  return applyAction(s, { type: 'play', player: 1, cardIds: [nap.id] })
}

function defuseTurn(): GameState {
  const s = setup(2, 5)
  moveTop(s, 'boom')
  return applyAction(s, { type: 'draw', player: 0 })
}

function giveTurn(): GameState {
  const s = setup(2, 31)
  s.phase = 'give'
  s.giveTo = 1
  s.awaiting = [0]
  s.turn = { player: 1, left: 1 }
  return s
}

describe('timed prompts', () => {
  it('uses a ten second limit', () => {
    expect(PROMPT_TIMEOUT_MS).toBe(10_000)
  })

  it('flags nope, defuse and give prompts for the human', () => {
    expect(timedPrompt(nopeWindow())).toBe('nope')
    expect(timedPrompt(defuseTurn())).toBe('defuse')
    expect(timedPrompt(giveTurn())).toBe('give')
    expect(timedPrompt(setup(2, 7))).toBeNull()
  })

  it('gives each nope prompt instance its own key', () => {
    const s = nopeWindow()
    const first = promptKey(s)
    s.pending!.nopes = 1
    expect(promptKey(s)).not.toBe(first)
    expect(promptKey(setup(2, 7))).toBeNull()
  })
})

describe('timeoutAction', () => {
  it('passes the nope window', () => {
    expect(timeoutAction(nopeWindow())).toEqual({
      type: 'passNope',
      player: 0,
    })
  })

  it('plays a Treat at a seeded random deck position', () => {
    const s = defuseTurn()
    const treat = inHand(s, 0, 'defuse')
    const deckIndex = Math.floor(
      (s.rng >>> 0) % (s.deck.length + 1),
    )
    expect(timeoutAction(s)).toEqual({
      type: 'defuse',
      player: 0,
      cardId: treat.id,
      deckIndex,
    })
  })

  it('gives a seeded random card from the hand', () => {
    const s = giveTurn()
    const index = Math.floor((s.rng >>> 0) % s.players[0].hand.length)
    expect(timeoutAction(s)).toEqual({
      type: 'give',
      player: 0,
      cardId: s.players[0].hand[index].id,
    })
  })
})