import { create } from 'zustand'
import { chooseBotAction } from '../engine/bot'
import { cardName } from '../engine/cards'
import { applyAction, createGame } from '../engine/game'
import type { Action, Card, GameState } from '../engine/types'

export const HUMAN = 0
export const BOT_DELAY_MS = 650
const BOT_NAMES = ['Biscuit', 'Mochi', 'Waffles']

export interface DrawEvent {
  id: number
  player: number
  card: Card
  /** Face-up for the human, or for everyone when a Boom Corgi is drawn. */
  reveal: boolean
  /** Table state before the draw, shown while the reveal plays. */
  before?: GameState
}

export interface PlayEvent {
  id: number
  /** Who the cards move from (the victim, for a steal). */
  player: number
  /** Receiver of a Give or a steal; null for the discard pile. */
  to: number | null
  cards: Card[]
  faceDown: boolean
  /** Flip from back to face at the source before flying. */
  flip?: boolean
  /** Table state before the play, shown while the packet flies. */
  before?: GameState
}

interface GameStore {
  state: GameState | null
  log: string[]
  draws: DrawEvent[]
  plays: PlayEvent[]
  start: (bots: number, seed?: number) => void
  act: (action: Action) => void
  botStep: () => void
  shiftDraw: () => void
  shiftPlay: () => void
  reset: () => void
}

let drawSeq = 0
let playSeq = 0

function drawEvent(s: GameState, action: Action): DrawEvent | null {
  if (action.type !== 'draw') return null
  const card = s.deck.at(-1)
  if (!card) return null
  return {
    id: ++drawSeq,
    player: action.player,
    card,
    reveal: action.player === HUMAN || card.kind === 'boom',
    before: s,
  }
}

function playEvent(s: GameState, action: Action): PlayEvent | null {
  const hand = (id: number) => s.players.find((p) => p.id === id)!.hand
  const stealing = action.type === 'steal' && s.stealFrom !== null
  const cards = stealing
    ? hand(s.stealFrom!).filter((c) => c.id === action.cardId)
    : action.type === 'play'
      ? action.cardIds.map((id) => hand(action.player).find((c) => c.id === id)!)
      : action.type === 'nope' ||
          action.type === 'defuse' ||
          action.type === 'give'
        ? hand(action.player).filter((c) => c.id === action.cardId)
        : []
  if (cards.length === 0) return null
  const giving = action.type === 'give'
  return {
    id: ++playSeq,
    player: stealing ? s.stealFrom! : action.player,
    to: stealing ? action.player : giving ? s.giveTo : null,
    cards,
    faceDown: giving,
    flip: stealing,
    before: s,
  }
}

/** True when every player the engine waits on is a bot. */
export const hasBotMove = (s: GameState) =>
  s.phase !== 'over' &&
  s.awaiting.length > 0 &&
  !s.awaiting.includes(HUMAN)

const who = (s: GameState, id: number) =>
  id === HUMAN ? 'You' : s.players.find((p) => p.id === id)!.name

function describe(
  s: GameState,
  action: Action,
  next: GameState,
): string | null {
  switch (action.type) {
    case 'play': {
      const hand = s.players.find((p) => p.id === action.player)!.hand
      const cards = action.cardIds.map((id) => hand.find((c) => c.id === id)!)
      const label =
        cards.length === 1
          ? cardName(cards[0].kind)
          : cards.length === 5
            ? 'a rainbow combo'
            : cards.length === 3
              ? 'a triple'
              : 'a pair'
      return `${who(s, action.player)} played ${label}`
    }
    case 'draw': {
      const drawer = next.players.find((p) => p.id === action.player)!
      if (!drawer.alive) {
        return `${who(s, action.player)} drew a Boom Corgi and exploded!`
      }
      return next.phase === 'defuse'
        ? `${who(s, action.player)} drew a Boom Corgi!`
        : `${who(s, action.player)} drew a card`
    }
    case 'defuse':
      return `${who(s, action.player)} played a Treat and hid the Boom Corgi`
    case 'nope':
      return `${who(s, action.player)} played Bork!`
    case 'give':
      return `${who(s, action.player)} gave a card to ${who(s, s.giveTo!)}`
    case 'steal':
      return `${who(s, action.player)} stole a card from ${who(s, s.stealFrom!)}`
    case 'passNope':
      return null
  }
}

export const useGameStore = create<GameStore>()((set, get) => ({
  state: null,
  log: [],
  draws: [],
  plays: [],
  start: (bots, seed = Date.now()) => {
    drawSeq = 0
    playSeq = 0
    const state = createGame(
      [
        { id: HUMAN, name: 'You' },
        ...BOT_NAMES.slice(0, bots).map((name, i) => ({ id: i + 1, name })),
      ],
      seed,
    )
    set({
      state,
      log: [`${bots + 1} corgis at the table. Your turn.`],
      draws: [],
      plays: [],
    })
  },
  act: (action) => {
    const s = get().state
    if (!s || get().draws.length > 0 || get().plays.length > 0) return
    const next = applyAction(s, action)
    const entry = describe(s, action, next)
    const draw = drawEvent(s, action)
    const play = playEvent(s, action)
    set({
      state: next,
      log: entry ? [...get().log, entry].slice(-8) : get().log,
      draws: draw ? [...get().draws, draw] : get().draws,
      plays: play ? [...get().plays, play] : get().plays,
    })
  },
  botStep: () => {
    const s = get().state
    if (!s || get().draws.length > 0 || get().plays.length > 0) return
    if (!hasBotMove(s)) return

    let state = s
    let log = get().log
    let draws = get().draws
    let plays = get().plays

    // Consecutive bots passing the nope window are one silent beat, not a
    // 650ms beat each. Stop at a Bork! or once the window resolves.
    for (;;) {
      const id = state.awaiting.find((p) => p !== HUMAN)!
      const action = chooseBotAction(state, id)
      const next = applyAction(state, action)
      const entry = describe(state, action, next)
      if (entry) log = [...log, entry].slice(-8)
      const draw = drawEvent(state, action)
      if (draw) draws = [...draws, draw]
      const play = playEvent(state, action)
      if (play) plays = [...plays, play]
      state = next
      if (
        action.type !== 'passNope' ||
        state.phase !== 'nope' ||
        !hasBotMove(state)
      ) {
        break
      }
    }

    set({ state, log, draws, plays })
  },
  shiftDraw: () => set({ draws: get().draws.slice(1) }),
  shiftPlay: () => set({ plays: get().plays.slice(1) }),
  reset: () => {
    drawSeq = 0
    playSeq = 0
    set({ state: null, log: [], draws: [], plays: [] })
  },
}))