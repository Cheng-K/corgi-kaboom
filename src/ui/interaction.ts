import { BREEDS } from '../engine/game'
import type { Action, Card, CardKind, GameState } from '../engine/types'

export type ComboChoice = 'pair' | 'triple' | 'rainbow'

export type Interaction =
  | { mode: 'idle' }
  | { mode: 'breed'; breed: CardKind }
  | { mode: 'combo'; combo: ComboChoice; cardIds: number[] }
  | { mode: 'name'; cardIds: number[]; target: number }
  | { mode: 'favor'; cardId: number }
  | { mode: 'defuse'; cardId: number }

export type ClickTarget =
  | { kind: 'card'; cardId: number }
  | { kind: 'player'; playerId: number }
  | { kind: 'deck' }
  | { kind: 'deckSlot'; deckIndex: number }
  | { kind: 'discard'; cardId?: number }
  | { kind: 'combo'; combo: ComboChoice }
  | { kind: 'breed'; breed: CardKind }
  | { kind: 'stealCard'; cardId: number }
  | { kind: 'felt' }

export interface ClickResult {
  ui: Interaction
  action?: Action
  notice?: string
}

export interface ComboOption {
  combo: ComboChoice
  cardIds: number[]
}

export const IDLE: Interaction = { mode: 'idle' }

export const NO_COMBO_NOTICE =
  'Need 2 of the same breed, or all five for a rainbow.'

const handOf = (s: GameState, humanId: number) =>
  s.players.find((p) => p.id === humanId)?.hand ?? []

const noop = (ui: Interaction): ClickResult => ({ ui })

const act = (action: Action): ClickResult => ({ ui: IDLE, action })

const isTarget = (s: GameState, humanId: number, id: number) =>
  id !== humanId && s.players.some((p) => p.id === id && p.alive)

/**
 * Every combo this breed stack can build: pair and triple from its own
 * copies, plus a rainbow when the hand holds all five breeds.
 */
export function comboOptions(hand: Card[], breed: CardKind): ComboOption[] {
  const same = hand.filter((c) => c.kind === breed)
  const options: ComboOption[] = []
  if (same.length >= 2) {
    options.push({
      combo: 'pair',
      cardIds: same.slice(0, 2).map((c) => c.id),
    })
  }
  if (same.length >= 3) {
    options.push({
      combo: 'triple',
      cardIds: same.slice(0, 3).map((c) => c.id),
    })
  }
  if (BREEDS.every((b) => hand.some((c) => c.kind === b))) {
    options.push({
      combo: 'rainbow',
      cardIds: BREEDS.map((b) => hand.find((c) => c.kind === b)!.id),
    })
  }
  return options
}

export const selectedIds = (ui: Interaction): number[] => {
  switch (ui.mode) {
    case 'combo':
    case 'name':
      return ui.cardIds
    case 'favor':
    case 'defuse':
      return [ui.cardId]
    case 'idle':
    case 'breed':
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
  if (BREEDS.includes(card.kind)) {
    const options = comboOptions(handOf(s, humanId), card.kind)
    if (options.length === 0) return { ui: IDLE, notice: NO_COMBO_NOTICE }
    if (options.length === 1) {
      const [only] = options
      return noop({
        mode: 'combo',
        combo: only.combo,
        cardIds: only.cardIds,
      })
    }
    return noop({ mode: 'breed', breed: card.kind })
  }
  return act({ type: 'play', player: humanId, cardIds: [card.id] })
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
    if (
      target.kind === 'card' &&
      handOf(s, humanId).some((c) => c.id === target.cardId)
    ) {
      return act({ type: 'give', player: humanId, cardId: target.cardId })
    }
    return noop(ui)
  }

  if (s.phase === 'steal') {
    if (!s.awaiting.includes(humanId)) return noop(ui)
    const victim = s.players.find((p) => p.id === s.stealFrom)
    if (
      target.kind === 'stealCard' &&
      victim?.hand.some((c) => c.id === target.cardId)
    ) {
      return act({
        type: 'steal',
        player: humanId,
        cardId: target.cardId,
      })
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
        if (ui.combo === 'pair') {
          return act({
            type: 'play',
            player: humanId,
            cardIds: ui.cardIds,
            target: target.playerId,
          })
        }
        if (ui.combo === 'triple') {
          return noop({
            mode: 'name',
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
        ui.combo !== 'rainbow' ||
        target.cardId === undefined ||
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
    case 'combo': {
      if (ui.mode !== 'breed') return noop(ui)
      const option = comboOptions(handOf(s, humanId), ui.breed).find(
        (o) => o.combo === target.combo,
      )
      return option
        ? noop({
            mode: 'combo',
            combo: option.combo,
            cardIds: option.cardIds,
          })
        : noop(ui)
    }
    case 'breed':
      return ui.mode === 'name' && BREEDS.includes(target.breed)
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
    case 'stealCard':
      return noop(ui)
    case 'deckSlot':
      return noop(ui)
  }
}

export function hint(s: GameState, ui: Interaction, humanId = 0): string {
  if (s.phase === 'over') return ''
  const you = s.players.find((p) => p.id === humanId)
  if (you && !you.alive) return 'You are out — watching the corgis finish.'

  if (s.phase === 'nope' && s.awaiting.includes(humanId)) {
    return 'Click your Bork! to cancel it.'
  }
  if (s.phase === 'defuse' && s.awaiting.includes(humanId)) {
    return ui.mode === 'defuse'
      ? 'Click a marker on the deck to hide the Boom Corgi.'
      : 'Click your Treat to save yourself.'
  }
  if (s.phase === 'give' && s.awaiting.includes(humanId)) {
    return 'Click a card to give it away.'
  }
  if (s.phase === 'steal' && s.awaiting.includes(humanId)) {
    return 'Click a hidden card to steal it.'
  }
  if (s.phase !== 'play' || s.turn.player !== humanId) return ''

  switch (ui.mode) {
    case 'favor':
      return 'Choose a corgi to ask for a card.'
    case 'breed':
      return 'Choose a combo.'
    case 'combo':
      return ui.combo === 'rainbow'
        ? 'Take a card from the discard pile.'
        : 'Choose a corgi to steal from.'
    case 'name':
      return 'Name the breed to steal.'
    case 'defuse':
      return 'Click a marker on the deck to hide the Boom Corgi.'
    case 'idle':
      return 'Click the deck to draw, or play a card.'
  }
}