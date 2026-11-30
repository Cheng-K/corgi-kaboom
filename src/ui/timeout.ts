import type { Action, GameState } from '../engine/types'

export const PROMPT_TIMEOUT_MS = 10_000

export type TimedPrompt = 'nope' | 'defuse' | 'give'

export function timedPrompt(
  s: GameState,
  humanId = 0,
): TimedPrompt | null {
  if (!s.awaiting.includes(humanId)) return null
  if (s.phase === 'nope') return 'nope'
  if (s.phase === 'defuse') return 'defuse'
  if (s.phase === 'give') return 'give'
  return null
}

/** Changes whenever a fresh prompt starts, so the countdown restarts. */
export function promptKey(s: GameState, humanId = 0): string | null {
  const kind = timedPrompt(s, humanId)
  if (!kind) return null
  if (kind === 'nope') {
    return [
      kind,
      s.turn.player,
      s.pending?.nopes ?? 0,
      s.pending?.action.cardIds.join(',') ?? '',
    ].join(':')
  }
  if (kind === 'defuse') return `${kind}:${s.exploding?.id ?? ''}`
  return `${kind}:${s.giveTo}:${s.turn.player}`
}

/** The move made for the player when the countdown reaches zero. */
export function timeoutAction(
  s: GameState,
  humanId = 0,
): Action | null {
  const kind = timedPrompt(s, humanId)
  const hand =
    s.players.find((p) => p.id === humanId)?.hand ?? []

  if (kind === 'nope') {
    return { type: 'passNope', player: humanId }
  }
  if (kind === 'defuse') {
    const treat = hand.find((c) => c.kind === 'defuse')
    if (!treat) return null
    return {
      type: 'defuse',
      player: humanId,
      cardId: treat.id,
      deckIndex: Math.floor((s.rng >>> 0) % (s.deck.length + 1)),
    }
  }
  if (kind === 'give') {
    if (hand.length === 0) return null
    const index = Math.floor((s.rng >>> 0) % hand.length)
    return {
      type: 'give',
      player: humanId,
      cardId: hand[index].id,
    }
  }
  return null
}