import { create } from 'zustand'
import { chooseBotAction } from '../engine/bot'
import { cardName } from '../engine/cards'
import { applyAction, createGame } from '../engine/game'
import type { Action, GameState } from '../engine/types'

export const HUMAN = 0
export const BOT_DELAY_MS = 650
const BOT_NAMES = ['Biscuit', 'Mochi', 'Waffles']

interface GameStore {
  state: GameState | null
  log: string[]
  start: (bots: number, seed?: number) => void
  act: (action: Action) => void
  botStep: () => void
  reset: () => void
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
    case 'passNope':
      return null
  }
}

export const useGameStore = create<GameStore>()((set, get) => ({
  state: null,
  log: [],
  start: (bots, seed = Date.now()) => {
    const state = createGame(
      [
        { id: HUMAN, name: 'You' },
        ...BOT_NAMES.slice(0, bots).map((name, i) => ({ id: i + 1, name })),
      ],
      seed,
    )
    set({ state, log: [`${bots + 1} corgis at the table. Your turn.`] })
  },
  act: (action) => {
    const s = get().state
    if (!s) return
    const next = applyAction(s, action)
    const entry = describe(s, action, next)
    set({
      state: next,
      log: entry ? [...get().log, entry].slice(-8) : get().log,
    })
  },
  botStep: () => {
    const s = get().state
    if (!s || !hasBotMove(s)) return
    const id = s.awaiting.find((p) => p !== HUMAN)!
    const action = chooseBotAction(s, id)
    const next = applyAction(s, action)
    const entry = describe(s, action, next)
    set({
      state: next,
      log: entry ? [...get().log, entry].slice(-8) : get().log,
    })
  },
  reset: () => set({ state: null, log: [] }),
}))