export type CardKind =
  | 'boom'
  | 'defuse'
  | 'nope'
  | 'attack'
  | 'skip'
  | 'shuffle'
  | 'future'
  | 'favor'
  | 'pembroke'
  | 'cardigan'
  | 'fluffy'
  | 'sable'
  | 'tricolor'

export interface Card {
  id: number
  kind: CardKind
}

export interface Player {
  id: number
  name: string
  hand: Card[]
  alive: boolean
}

export type Phase = 'play' | 'nope' | 'defuse' | 'give' | 'steal' | 'over'

export interface PlayAction {
  type: 'play'
  player: number
  cardIds: number[]
  target?: number
  namedKind?: CardKind
  discardCardId?: number
}

export type Action =
  | PlayAction
  | { type: 'draw'; player: number }
  | { type: 'nope'; player: number; cardId: number }
  | { type: 'passNope'; player: number }
  | { type: 'defuse'; player: number; cardId: number; deckIndex: number }
  | { type: 'give'; player: number; cardId: number }
  | { type: 'steal'; player: number; cardId: number }

export interface Pending {
  action: PlayAction
  nopes: number
  passed: number[]
}

export interface GameState {
  players: Player[]
  /** Last element is the top of the draw pile. */
  deck: Card[]
  discard: Card[]
  turn: { player: number; left: number }
  phase: Phase
  /** Player ids who must act next. */
  awaiting: number[]
  pending: Pending | null
  /** Boom corgi held between drawing it and defusing it. */
  exploding: Card | null
  /** Favor recipient while phase is 'give'. */
  giveTo: number | null
  /** Pair victim while phase is 'steal'. */
  stealFrom: number | null
  peek: { player: number; cards: Card[] } | null
  winner: number | null
  rng: number
}
