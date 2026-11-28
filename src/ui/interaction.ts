import { BREEDS, comboOf } from '../engine/game'
import type { Action, Card, CardKind, GameState } from '../engine/types'

export type Interaction =
  | { mode: 'idle' }
  | { mode: 'combo'; cardIds: number[] }
  | { mode: 'favor'; cardId: number }
  | { mode: 'breed'; cardIds: number[]; target: number }
  | { mode: 'defuse'; cardId: number }

export type ClickTarget =
  | { kind: 'card'; cardId: number }
  | { kind: 'player'; playerId: number }
  | { kind: 'deck' }
  | { kind: 'deckSlot'; deckIndex: number }
  | { kind: 'discard'; cardId?: number }
  | { kind: 'breed'; breed: CardKind }
  | { kind: 'felt' }

export interface ClickResult {
  ui: Interaction
  action?: Action
}

export const IDLE: Interaction = { mode: 'idle' }

const handOf = (s: GameState, humanId: number) =>
  s.players.find((p) => p.id === humanId)?.hand ?? []

const cardsOf = (s: GameState, humanId: number, ids: number[]) =>
  ids
    .map((id) => handOf(s, humanId).find((c) => c.id === id))
    .filter((c): c is Card => Boolean(c))

const noop = (ui: Interaction): ClickResult => ({ ui })

const act = (action: Action): ClickResult => ({ ui: IDLE, action })

const isTarget = (s: GameState, humanId: number, id: number) =>
  id !== humanId && s.players.some((p) => p.id === id && p.alive)

export const selectedIds = (ui: Interaction): number[] => {
  switch (ui.mode) {
    case 'combo':
    case 'breed':
      return ui.cardIds
    case 'favor':
    case 'defuse':
      return [ui.cardId]
    case 'idle':
      return []
  }
}

function clickCard(
  s: GameState,
  ui: Interaction,
  cardId: number,
  humanId: number,
): ClickResult {
  const card = handOf(s, humanId).find((c) => c.id === cardId)
  if (!card) return noop(ui)
  if (card.kind === 'defuse' || card.kind === 'nope') return noop(ui)
  if (card.kind === 'favor') {
    return noop({ mode: 'favor', cardId: card.id })
  }
  if (BREEDS.includes(card.kind)) return selectBreed(s, ui, card, humanId)
  return act({ type: 'play', player: humanId, cardIds: [card.id] })
}

/**
 * A selection must be extendable into pair, triple or rainbow: either all
 * the same breed (max 3) or all different breeds (max 5).
 */
function canSelect(cards: Card[]): boolean {
  if (!cards.every((c) => BREEDS.includes(c.kind))) return false
  const distinct = new Set(cards.map((c) => c.kind)).size
  if (distinct === cards.length) return cards.length <= 5
  const first = cards[0].kind
  return cards.every((c) => c.kind === first) && cards.length <= 3
}

function selectBreed(
  s: GameState,
  ui: Interaction,
  card: Card,
  humanId: number,
): ClickResult {
  const selected = ui.mode === 'combo' ? ui.cardIds : []
  if (selected.includes(card.id)) {
    const rest = selected.filter((id) => id !== card.id)
    return noop(
      rest.length === 0 ? IDLE : { mode: 'combo', cardIds: rest },
    )
  }
  const candidate = [...selected, card.id]
  if (!canSelect(cardsOf(s, humanId, candidate))) return noop(ui)
  return noop({ mode: 'combo', cardIds: candidate })
}

export function click(
  s: GameState,
  ui: Interaction,
  target: ClickTarget,
  humanId = 0,
): ClickResult {
  if (s.phase === 'over') return noop(ui)

  if (s.phase === 'nope') {
    if (!s.awaiting.includes(humanId)) return noop(ui)
    if (target.kind === 'felt') {
      return act({ type: 'passNope', player: humanId })
    }
    if (target.kind === 'card') {
      const card = handOf(s, humanId).find((c) => c.id === target.cardId)
      if (card?.kind === 'nope') {
        return act({ type: 'nope', player: humanId, cardId: card.id })
      }
    }
    return noop(ui)
  }

  if (s.phase === 'defuse') {
    if (!s.awaiting.includes(humanId)) return noop(ui)
    if (target.kind === 'card') {
      const card = handOf(s, humanId).find((c) => c.id === target.cardId)
      return card?.kind === 'defuse'
        ? noop({ mode: 'defuse', cardId: card.id })
        : noop(ui)
    }
    if (target.kind === 'deckSlot' && ui.mode === 'defuse') {
      const { deckIndex } = target
      if (
        !Number.isInteger(deckIndex) ||
        deckIndex < 0 ||
        deckIndex > s.deck.length
      ) {
        return noop(ui)
      }
      return act({
        type: 'defuse',
        player: humanId,
        cardId: ui.cardId,
        deckIndex,
      })
    }
    return noop(ui)
  }

  if (s.phase === 'give') {
    if (!s.awaiting.includes(humanId)) return noop(ui)
    if (target.kind === 'card' && handOf(s, humanId).some((c) => c.id === target.cardId)) {
      return act({ type: 'give', player: humanId, cardId: target.cardId })
    }
    return noop(ui)
  }

  if (s.turn.player !== humanId) return noop(ui)

  switch (target.kind) {
    case 'card':
      return clickCard(s, ui, target.cardId, humanId)
    case 'player': {
      if (!isTarget(s, humanId, target.playerId)) return noop(ui)
      if (ui.mode === 'favor') {
        return act({
          type: 'play',
          player: humanId,
          cardIds: [ui.cardId],
          target: target.playerId,
        })
      }
      if (ui.mode === 'combo') {
        const combo = comboOf(cardsOf(s, humanId, ui.cardIds))
        if (combo === 'pair') {
          return act({
            type: 'play',
            player: humanId,
            cardIds: ui.cardIds,
            target: target.playerId,
          })
        }
        if (combo === 'triple') {
          return noop({
            mode: 'breed',
            cardIds: ui.cardIds,
            target: target.playerId,
          })
        }
      }
      return noop(ui)
    }
    case 'deck':
      return ui.mode === 'idle'
        ? act({ type: 'draw', player: humanId })
        : noop(ui)
    case 'discard': {
      if (
        ui.mode !== 'combo' ||
        target.cardId === undefined ||
        comboOf(cardsOf(s, humanId, ui.cardIds)) !== 'rainbow' ||
        !s.discard.some((c) => c.id === target.cardId)
      ) {
        return noop(ui)
      }
      return act({
        type: 'play',
        player: humanId,
        cardIds: ui.cardIds,
        discardCardId: target.cardId,
      })
    }
    case 'breed':
      return ui.mode === 'breed' && BREEDS.includes(target.breed)
        ? act({
            type: 'play',
            player: humanId,
            cardIds: ui.cardIds,
            target: ui.target,
            namedKind: target.breed,
          })
        : noop(ui)
    case 'felt':
      return noop(IDLE)
    case 'deckSlot':
      return noop(ui)
  }
}

export function hint(s: GameState, ui: Interaction, humanId = 0): string {
  if (s.phase === 'over') return ''
  const you = s.players.find((p) => p.id === humanId)
  if (you && !you.alive) return 'You are out — watching the corgis finish.'

  if (s.phase === 'nope' && s.awaiting.includes(humanId)) {
    return 'Click your Bork! to cancel it, or the table to let it happen.'
  }
  if (s.phase === 'defuse' && s.awaiting.includes(humanId)) {
    return ui.mode === 'defuse'
      ? 'Click a marker on the deck to hide the Boom Corgi.'
      : 'Click your Treat to save yourself.'
  }
  if (s.phase === 'give' && s.awaiting.includes(humanId)) {
    return 'Click a card to give it away.'
  }
  if (s.phase !== 'play' || s.turn.player !== humanId) return ''

  switch (ui.mode) {
    case 'favor':
      return 'Click a corgi to target.'
    case 'breed':
      return 'Click a breed to name it.'
    case 'combo': {
      const combo = comboOf(cardsOf(s, humanId, ui.cardIds))
      if (combo === 'pair' || combo === 'triple') {
        return 'Click a corgi to target.'
      }
      if (combo === 'rainbow') {
        return 'Click a card in the discard pile.'
      }
      return 'Click more breed cards to build a combo, or the table to cancel.'
    }
    case 'defuse':
      return 'Click a marker on the deck to hide the Boom Corgi.'
    case 'idle':
      return 'Click the deck to draw, or play a card.'
  }
}