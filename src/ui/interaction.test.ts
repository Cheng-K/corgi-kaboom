import { describe, expect, it } from 'vitest'
import { BREEDS, applyAction } from '../engine/game'
import {
  emptyHand,
  inHand,
  moveTop,
  setup,
  take,
} from '../engine/test-helpers'
import type { GameState } from '../engine/types'
import { IDLE, click, hint } from './interaction'

function playTurn(seed = 7): GameState {
  return setup(2, seed)
}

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

function twoPembrokes(): CardIds {
  const s = playTurn()
  emptyHand(s, 0)
  const ids = [take(s, 0, 'pembroke'), take(s, 0, 'pembroke')].map(
    (c) => c.id,
  )
  return { s, ids }
}

interface CardIds {
  s: GameState
  ids: number[]
}

describe('interaction reducer', () => {
  it('draws when the deck is clicked on your turn', () => {
    const s = playTurn()
    const r = click(s, IDLE, { kind: 'deck' })
    expect(r.action).toEqual({ type: 'draw', player: 0 })
    expect(r.ui).toEqual(IDLE)
  })

  it('ignores clicks when it is not your turn', () => {
    const s = playTurn()
    s.turn = { player: 1, left: 1 }
    s.awaiting = [1]
    take(s, 0, 'skip')
    const nap = inHand(s, 0, 'skip')
    const r = click(s, IDLE, { kind: 'card', cardId: nap.id })
    expect(r.action).toBeUndefined()
    expect(r.ui).toEqual(IDLE)
  })

  it('plays a single action card with one click', () => {
    const s = playTurn()
    take(s, 0, 'skip')
    const nap = inHand(s, 0, 'skip')
    const r = click(s, IDLE, { kind: 'card', cardId: nap.id })
    expect(r.action).toEqual({
      type: 'play',
      player: 0,
      cardIds: [nap.id],
    })
    expect(r.ui).toEqual(IDLE)
  })

  it('waits for a target before playing Puppy Eyes', () => {
    const s = playTurn()
    take(s, 0, 'favor')
    const favor = inHand(s, 0, 'favor')

    const picked = click(s, IDLE, { kind: 'card', cardId: favor.id })
    expect(picked.action).toBeUndefined()
    expect(picked.ui).toEqual({ mode: 'favor', cardId: favor.id })

    const played = click(s, picked.ui, { kind: 'player', playerId: 1 })
    expect(played.action).toEqual({
      type: 'play',
      player: 0,
      cardIds: [favor.id],
      target: 1,
    })
    expect(played.ui).toEqual(IDLE)
  })

  it('cancels a pending action when the felt is clicked', () => {
    const s = playTurn()
    take(s, 0, 'favor')
    const favor = inHand(s, 0, 'favor')
    const picked = click(s, IDLE, { kind: 'card', cardId: favor.id })
    const r = click(s, picked.ui, { kind: 'felt' })
    expect(r.action).toBeUndefined()
    expect(r.ui).toEqual(IDLE)
  })

  it('opens the popup when a breed stack has several combos', () => {
    const s = playTurn()
    emptyHand(s, 0)
    const pembrokes = [
      take(s, 0, 'pembroke'),
      take(s, 0, 'pembroke'),
    ].map((c) => c.id)
    for (const breed of BREEDS.filter((b) => b !== 'pembroke')) {
      take(s, 0, breed)
    }

    const picked = click(s, IDLE, {
      kind: 'card',
      cardId: pembrokes[0],
    })
    expect(picked.ui).toEqual({ mode: 'breed', breed: 'pembroke' })

    const pair = click(s, picked.ui, { kind: 'combo', combo: 'pair' })
    expect(pair.ui).toEqual({
      mode: 'combo',
      combo: 'pair',
      cardIds: pembrokes,
    })

    const rainbowIds = [
      pembrokes[0],
      ...BREEDS.filter((b) => b !== 'pembroke').map((b) =>
        inHand(s, 0, b).id,
      ),
    ]
    const rainbow = click(s, picked.ui, {
      kind: 'combo',
      combo: 'rainbow',
    })
    expect(rainbow.ui).toEqual({
      mode: 'combo',
      combo: 'rainbow',
      cardIds: rainbowIds,
    })

    const triple = click(s, picked.ui, {
      kind: 'combo',
      combo: 'triple',
    })
    expect(triple.ui).toEqual(picked.ui)
  })

  it('skips the combo step when only one combo is possible', () => {
    const { s, ids } = twoPembrokes()
    const picked = click(s, IDLE, { kind: 'card', cardId: ids[0] })
    expect(picked.ui).toEqual({
      mode: 'combo',
      combo: 'pair',
      cardIds: ids,
    })
  })

  it('plays a pair by targeting a corgi', () => {
    const { s, ids } = twoPembrokes()
    const picked = click(s, IDLE, { kind: 'card', cardId: ids[0] })
    const played = click(s, picked.ui, { kind: 'player', playerId: 1 })
    expect(played.action).toEqual({
      type: 'play',
      player: 0,
      cardIds: ids,
      target: 1,
    })
    expect(played.ui).toEqual(IDLE)
  })

  it('asks for a breed after targeting a triple', () => {
    const s = playTurn()
    emptyHand(s, 0)
    const ids = [0, 1, 2].map(() => take(s, 0, 'fluffy').id)

    const stack = click(s, IDLE, { kind: 'card', cardId: ids[0] })
    expect(stack.ui).toEqual({ mode: 'breed', breed: 'fluffy' })

    const picked = click(s, stack.ui, { kind: 'combo', combo: 'triple' })
    expect(picked.ui).toEqual({
      mode: 'combo',
      combo: 'triple',
      cardIds: ids,
    })

    const targeted = click(s, picked.ui, { kind: 'player', playerId: 1 })
    expect(targeted.action).toBeUndefined()
    expect(targeted.ui).toEqual({
      mode: 'name',
      cardIds: ids,
      target: 1,
    })

    const played = click(s, targeted.ui, { kind: 'breed', breed: 'fluffy' })
    expect(played.action).toEqual({
      type: 'play',
      player: 0,
      cardIds: ids,
      target: 1,
      namedKind: 'fluffy',
    })
  })

  it('takes a chosen discard card with a rainbow', () => {
    const s = playTurn()
    emptyHand(s, 0)
    const ids = BREEDS.map((breed) => take(s, 0, breed).id)
    s.discard.push({ id: 500, kind: 'defuse' })

    const picked = click(s, IDLE, { kind: 'card', cardId: ids[0] })
    expect(picked.ui).toEqual({
      mode: 'combo',
      combo: 'rainbow',
      cardIds: ids,
    })

    const played = click(s, picked.ui, { kind: 'discard', cardId: 500 })
    expect(played.action).toEqual({
      type: 'play',
      player: 0,
      cardIds: ids,
      discardCardId: 500,
    })
  })

  it('explains why a lone breed card cannot be played', () => {
    const s = playTurn()
    emptyHand(s, 0)
    const lone = take(s, 0, 'pembroke')

    const r = click(s, IDLE, { kind: 'card', cardId: lone.id })
    expect(r.action).toBeUndefined()
    expect(r.ui).toEqual(IDLE)
    expect(r.notice).toMatch(/2 of the same breed/i)
  })

  it('nopes a bot card when the Bork! card is clicked', () => {
    const s = nopeWindow()
    const nope = inHand(s, 0, 'nope')
    const r = click(s, IDLE, { kind: 'card', cardId: nope.id })
    expect(r.action).toEqual({ type: 'nope', player: 0, cardId: nope.id })
  })

  it('passes a nope window when the felt is clicked', () => {
    const s = nopeWindow()
    const r = click(s, IDLE, { kind: 'felt' })
    expect(r.action).toEqual({ type: 'passNope', player: 0 })
  })

  it('places a Boom Corgi after clicking a Treat and then a deck marker', () => {
    const s = defuseTurn()
    const treat = inHand(s, 0, 'defuse')

    const picked = click(s, IDLE, { kind: 'card', cardId: treat.id })
    expect(picked.ui).toEqual({ mode: 'defuse', cardId: treat.id })

    const placed = click(s, picked.ui, {
      kind: 'deckSlot',
      deckIndex: s.deck.length,
    })
    expect(placed.action).toEqual({
      type: 'defuse',
      player: 0,
      cardId: treat.id,
      deckIndex: s.deck.length,
    })
  })

  it('gives the clicked card when a favor is pending', () => {
    const s = giveTurn()
    const card = s.players[0].hand[0]
    const r = click(s, IDLE, { kind: 'card', cardId: card.id })
    expect(r.action).toEqual({
      type: 'give',
      player: 0,
      cardId: card.id,
    })
  })

  it('steals the hidden card clicked after a pair', () => {
    const s = playTurn()
    s.phase = 'steal'
    s.stealFrom = 1
    s.awaiting = [0]
    const card = s.players[1].hand[0]
    const r = click(s, IDLE, { kind: 'stealCard', cardId: card.id })
    expect(r.action).toEqual({
      type: 'steal',
      player: 0,
      cardId: card.id,
    })
  })

  it('ignores hidden cards when no pair pick is pending', () => {
    const s = playTurn()
    const r = click(s, IDLE, {
      kind: 'stealCard',
      cardId: s.players[1].hand[0].id,
    })
    expect(r.action).toBeUndefined()
    expect(r.ui).toEqual(IDLE)
  })

  it('ignores cards that cannot be played during the play phase', () => {
    const s = playTurn()
    const defuse = inHand(s, 0, 'defuse')
    const r = click(s, IDLE, { kind: 'card', cardId: defuse.id })
    expect(r.action).toBeUndefined()
    expect(r.ui).toEqual(IDLE)
  })

  it('ignores clicks after the game is over', () => {
    const s = playTurn()
    s.phase = 'over'
    s.winner = 1
    s.awaiting = []
    const r = click(s, IDLE, { kind: 'deck' })
    expect(r.action).toBeUndefined()
  })
})

describe('hints', () => {
  it('points at the deck on an idle turn', () => {
    expect(hint(playTurn(), IDLE)).toMatch(/deck to draw/i)
  })

  it('asks for a corgi once a combo is picked', () => {
    const { s, ids } = twoPembrokes()
    const picked = click(s, IDLE, { kind: 'card', cardId: ids[0] })
    expect(hint(s, picked.ui)).toMatch(/corgi to steal/i)
  })

  it('explains what a lone breed card needs', () => {
    const s = playTurn()
    emptyHand(s, 0)
    const lone = take(s, 0, 'pembroke')
    const r = click(s, IDLE, { kind: 'card', cardId: lone.id })
    expect(r.notice).toMatch(/all five/i)
  })

  it('asks for a hidden card during a pair pick', () => {
    const s = playTurn()
    s.phase = 'steal'
    s.stealFrom = 1
    s.awaiting = [0]
    expect(hint(s, IDLE)).toMatch(/hidden card/i)
  })

  it('asks you to Bork! without a table hint', () => {
    const text = hint(nopeWindow(), IDLE)
    expect(text).toMatch(/Bork!/)
    expect(text).toMatch(/cancel/i)
    expect(text).not.toMatch(/table/i)
  })

  it('asks for a Treat while defusing', () => {
    expect(hint(defuseTurn(), IDLE)).toMatch(/Treat/)
  })
})