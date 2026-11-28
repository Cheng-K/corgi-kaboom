import { describe, expect, it } from 'vitest'
import { applyAction } from '../engine/game'
import {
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

  it('builds a pair from two matching breeds and targets a corgi', () => {
    const s = playTurn()
    take(s, 0, 'pembroke')
    take(s, 0, 'pembroke')
    const [a, b] = s.players[0].hand.filter((c) => c.kind === 'pembroke')

    const one = click(s, IDLE, { kind: 'card', cardId: a.id })
    expect(one.ui).toEqual({ mode: 'combo', cardIds: [a.id] })

    const two = click(s, one.ui, { kind: 'card', cardId: b.id })
    expect(two.ui).toEqual({ mode: 'combo', cardIds: [a.id, b.id] })

    const played = click(s, two.ui, { kind: 'player', playerId: 1 })
    expect(played.action).toEqual({
      type: 'play',
      player: 0,
      cardIds: [a.id, b.id],
      target: 1,
    })
  })

  it('asks for a breed after targeting a triple', () => {
    const s = playTurn()
    for (const _ of [0, 1, 2]) take(s, 0, 'fluffy')
    const [a, b, c] = s.players[0].hand.filter((x) => x.kind === 'fluffy')

    let ui = clickedCards(s, [a.id, b.id, c.id])
    const targeted = click(s, ui, { kind: 'player', playerId: 1 })
    expect(targeted.action).toBeUndefined()
    expect(targeted.ui).toEqual({
      mode: 'breed',
      cardIds: [a.id, b.id, c.id],
      target: 1,
    })

    const played = click(s, targeted.ui, { kind: 'breed', breed: 'fluffy' })
    expect(played.action).toEqual({
      type: 'play',
      player: 0,
      cardIds: [a.id, b.id, c.id],
      target: 1,
      namedKind: 'fluffy',
    })
  })

  it('takes a chosen discard card with a rainbow', () => {
    const s = playTurn()
    for (const breed of [
      'pembroke',
      'cardigan',
      'fluffy',
      'sable',
      'tricolor',
    ] as const) {
      take(s, 0, breed)
    }
    const ids = [
      inHand(s, 0, 'pembroke').id,
      inHand(s, 0, 'cardigan').id,
      inHand(s, 0, 'fluffy').id,
      inHand(s, 0, 'sable').id,
      inHand(s, 0, 'tricolor').id,
    ]
    s.discard.push({ id: 500, kind: 'defuse' })

    const ui = clickedCards(s, ids)
    const played = click(s, ui, { kind: 'discard', cardId: 500 })
    expect(played.action).toEqual({
      type: 'play',
      player: 0,
      cardIds: ids,
      discardCardId: 500,
    })
  })

  it('deselects a clicked card and ignores illegal additions', () => {
    const s = playTurn()
    for (const _ of [0, 1, 2]) take(s, 0, 'fluffy')
    const [a, b, c] = s.players[0].hand.filter((x) => x.kind === 'fluffy')

    const triple = clickedCards(s, [a.id, b.id, c.id])
    const four = click(s, triple, { kind: 'card', cardId: b.id })
    expect(four.ui).toEqual({ mode: 'combo', cardIds: [a.id, c.id] })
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

function clickedCards(s: GameState, ids: number[]) {
  let ui = IDLE
  for (const cardId of ids) {
    ui = click(s, ui, { kind: 'card', cardId }).ui
  }
  return ui
}

describe('hints', () => {
  it('points at the deck on an idle turn', () => {
    expect(hint(playTurn(), IDLE)).toMatch(/deck to draw/i)
  })

  it('asks for a corgi when a pair is selected', () => {
    const s = playTurn()
    take(s, 0, 'pembroke')
    take(s, 0, 'pembroke')
    const [a, b] = s.players[0].hand.filter((x) => x.kind === 'pembroke')
    expect(hint(s, clickedCards(s, [a.id, b.id]))).toMatch(/corgi/i)
  })

  it('explains the Bork! window', () => {
    expect(hint(nopeWindow(), IDLE)).toMatch(/Bork!/)
  })

  it('asks for a Treat while defusing', () => {
    expect(hint(defuseTurn(), IDLE)).toMatch(/Treat/)
  })
})