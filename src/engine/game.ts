import { nextRandom } from './rng'
import type {
  Action,
  Card,
  CardKind,
  GameState,
  PlayAction,
  Player,
} from './types'

export const BREEDS: CardKind[] = [
  'pembroke',
  'cardigan',
  'fluffy',
  'sable',
  'tricolor',
]

function buildDeck(): Card[] {
  const kinds: CardKind[] = [
    ...Array<CardKind>(4).fill('boom'),
    ...Array<CardKind>(6).fill('defuse'),
    ...Array<CardKind>(5).fill('nope'),
    ...Array<CardKind>(4).fill('attack'),
    ...Array<CardKind>(4).fill('skip'),
    ...Array<CardKind>(4).fill('shuffle'),
    ...Array<CardKind>(5).fill('future'),
    ...Array<CardKind>(4).fill('favor'),
    ...BREEDS.flatMap((b) => Array<CardKind>(4).fill(b)),
  ]
  return kinds.map((kind, id) => ({ id, kind }))
}

function shuffle(cards: Card[], s: { rng: number }): void {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(s) * (i + 1))
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
}

export function createGame(
  seats: { id: number; name: string }[],
  seed: number,
): GameState {
  if (seats.length < 2 || seats.length > 4) {
    throw new Error('table must have 2-4 players')
  }
  const state: GameState = {
    players: seats.map((p) => ({ ...p, hand: [], alive: true })),
    deck: [],
    discard: [],
    turn: { player: seats[0].id, left: 1 },
    phase: 'play',
    awaiting: [seats[0].id],
    pending: null,
    exploding: null,
    giveTo: null,
    stealFrom: null,
    peek: null,
    winner: null,
    rng: seed,
  }

  const all = buildDeck()
  const booms = all.filter((c) => c.kind === 'boom')
  const defuses = all.filter((c) => c.kind === 'defuse')
  const pool = all.filter((c) => c.kind !== 'boom' && c.kind !== 'defuse')
  shuffle(pool, state)

  for (const p of state.players) {
    p.hand.push(...pool.splice(0, 7), defuses.shift()!)
  }

  const n = state.players.length
  // 2-player variant: only the two dealt defuses exist.
  state.deck = [...pool, ...booms.slice(0, n - 1), ...(n >= 3 ? defuses : [])]
  shuffle(state.deck, state)
  return state
}

function player(s: GameState, id: number): Player {
  const p = s.players.find((q) => q.id === id)
  if (!p || !p.alive) throw new Error(`no active player ${id}`)
  return p
}

export function nextAlive(s: GameState, fromId: number): number {
  const i = s.players.findIndex((p) => p.id === fromId)
  for (let step = 1; step <= s.players.length; step++) {
    const p = s.players[(i + step) % s.players.length]
    if (p.alive) return p.id
  }
  throw new Error('no alive player')
}

function setTurn(s: GameState, playerId: number, left: number): void {
  if (playerId !== s.turn.player) s.peek = null
  s.turn = { player: playerId, left }
  s.phase = 'play'
  s.awaiting = [playerId]
}

function continueTurn(s: GameState): void {
  setTurn(s, s.turn.player, s.turn.left)
}

function endTurn(s: GameState): void {
  const left = s.turn.left - 1
  if (left > 0) setTurn(s, s.turn.player, left)
  else setTurn(s, nextAlive(s, s.turn.player), 1)
}

function requirePlayTurn(s: GameState, p: Player): void {
  if (s.phase !== 'play' || s.turn.player !== p.id) {
    throw new Error(`player ${p.id} cannot act now`)
  }
}

function eliminate(s: GameState, p: Player, boom: Card): void {
  s.discard.push(...p.hand, boom)
  p.hand = []
  p.alive = false
  const alive = s.players.filter((q) => q.alive)
  if (alive.length === 1) {
    s.phase = 'over'
    s.winner = alive[0].id
    s.awaiting = []
  } else {
    s.turn.left = 1
    endTurn(s)
  }
}

function draw(s: GameState, p: Player): void {
  requirePlayTurn(s, p)
  const card = s.deck.pop()
  if (!card) throw new Error('draw pile is empty')
  if (card.kind === 'boom') {
    if (p.hand.some((c) => c.kind === 'defuse')) {
      s.exploding = card
      s.phase = 'defuse'
      s.awaiting = [p.id]
    } else {
      eliminate(s, p, card)
    }
  } else {
    p.hand.push(card)
    endTurn(s)
  }
}

function defuse(
  s: GameState,
  p: Player,
  cardId: number,
  deckIndex: number,
): void {
  if (s.phase !== 'defuse' || s.turn.player !== p.id) {
    throw new Error(`player ${p.id} cannot defuse now`)
  }
  const i = p.hand.findIndex((c) => c.id === cardId && c.kind === 'defuse')
  if (i < 0) throw new Error('defuse card not in hand')
  if (
    !Number.isInteger(deckIndex) ||
    deckIndex < 0 ||
    deckIndex > s.deck.length
  ) {
    throw new Error('deck index out of range')
  }
  s.discard.push(p.hand.splice(i, 1)[0])
  s.deck.splice(deckIndex, 0, s.exploding!)
  s.exploding = null
  endTurn(s)
}

function openNope(s: GameState, action: PlayAction): void {
  // The actor implicitly passes on their own card; a nope reopens the
  // window to everyone, including the actor (counter-nope).
  s.pending = { action, nopes: 0, passed: [action.player] }
  s.phase = 'nope'
  s.awaiting = s.players
    .filter((p) => p.alive && p.id !== action.player)
    .map((p) => p.id)
}

function resolvePending(s: GameState): void {
  const { action, nopes } = s.pending!
  s.pending = null
  if (nopes % 2 === 1) {
    // Noped: the played cards stay discarded, the turn continues.
    continueTurn(s)
    return
  }
  const cards = action.cardIds.map(
    (id) => s.discard.find((c) => c.id === id)!,
  )
  const kind = cards[0].kind
  const combo = comboOf(cards)
  if (kind === 'skip') {
    endTurn(s)
    return
  }
  if (kind === 'attack') {
    const remaining = s.turn.left - 1
    setTurn(s, nextAlive(s, s.turn.player), remaining + 2)
    return
  }
  if (kind === 'shuffle') {
    shuffle(s.deck, s)
    continueTurn(s)
    return
  }
  if (kind === 'future') {
    s.peek = { player: action.player, cards: s.deck.slice(-3).reverse() }
    continueTurn(s)
    return
  }
  const target =
    action.target !== undefined ? player(s, action.target) : null
  const actor = player(s, action.player)
  if (kind === 'favor') {
    if (target && target.hand.length > 0) {
      s.phase = 'give'
      s.giveTo = action.player
      s.awaiting = [target.id]
    } else {
      continueTurn(s)
    }
    return
  }
  if (combo === 'pair') {
    if (target && target.hand.length > 0) {
      s.phase = 'steal'
      s.stealFrom = target.id
      s.awaiting = [actor.id]
    } else {
      continueTurn(s)
    }
    return
  }
  if (combo === 'triple') {
    const i = target
      ? target.hand.findIndex((c) => c.kind === action.namedKind)
      : -1
    if (target && i >= 0) actor.hand.push(target.hand.splice(i, 1)[0])
    continueTurn(s)
    return
  }
  if (combo === 'rainbow') {
    if (action.discardCardId !== undefined) {
      const i = s.discard.findIndex((c) => c.id === action.discardCardId)
      if (i >= 0) actor.hand.push(s.discard.splice(i, 1)[0])
    }
    continueTurn(s)
    return
  }
  throw new Error(`unsupported card ${kind}`)
}

export function comboOf(
  cards: Card[],
): 'pair' | 'triple' | 'rainbow' | null {
  if (!cards.every((c) => BREEDS.includes(c.kind))) return null
  if (cards.length === 2 && cards[0].kind === cards[1].kind) return 'pair'
  if (cards.length === 3 && cards.every((c) => c.kind === cards[0].kind)) {
    return 'triple'
  }
  if (cards.length === 5 && new Set(cards.map((c) => c.kind)).size === 5) {
    return 'rainbow'
  }
  return null
}

function requireTarget(
  s: GameState,
  p: Player,
  target: number | undefined,
): void {
  if (target === undefined || target === p.id) {
    throw new Error('invalid target')
  }
  player(s, target)
}

function play(s: GameState, p: Player, action: PlayAction): void {
  requirePlayTurn(s, p)
  if (action.cardIds.length === 0) throw new Error('no cards played')
  const cards = action.cardIds.map((id) => {
    const c = p.hand.find((h) => h.id === id)
    if (!c) throw new Error(`card ${id} not in hand`)
    return c
  })
  const kind = cards[0].kind
  const singleAction =
    cards.length === 1 &&
    (kind === 'attack' ||
      kind === 'skip' ||
      kind === 'shuffle' ||
      kind === 'future' ||
      kind === 'favor')
  const combo = comboOf(cards)
  if (!singleAction && !combo) throw new Error(`unsupported play of ${kind}`)
  if (kind === 'favor' || combo === 'pair' || combo === 'triple') {
    requireTarget(s, p, action.target)
  }
  if (combo === 'triple' && !action.namedKind) {
    throw new Error('triple needs a named card')
  }
  if (
    action.discardCardId !== undefined &&
    !s.discard.some((c) => c.id === action.discardCardId)
  ) {
    throw new Error('card not in discard')
  }
  for (const c of cards) {
    p.hand.splice(p.hand.indexOf(c), 1)
    s.discard.push(c)
  }
  openNope(s, action)
}

function give(s: GameState, p: Player, cardId: number): void {
  if (s.phase !== 'give' || !s.awaiting.includes(p.id)) {
    throw new Error(`player ${p.id} cannot give now`)
  }
  const i = p.hand.findIndex((c) => c.id === cardId)
  if (i < 0) throw new Error('card not in hand')
  player(s, s.giveTo!).hand.push(p.hand.splice(i, 1)[0])
  s.giveTo = null
  continueTurn(s)
}

function steal(s: GameState, p: Player, cardId: number): void {
  if (s.phase !== 'steal' || !s.awaiting.includes(p.id)) {
    throw new Error(`player ${p.id} cannot steal now`)
  }
  const victim = player(s, s.stealFrom!)
  const i = victim.hand.findIndex((c) => c.id === cardId)
  if (i < 0) throw new Error('card not in the victim hand')
  p.hand.push(victim.hand.splice(i, 1)[0])
  s.stealFrom = null
  continueTurn(s)
}

function nope(s: GameState, p: Player, cardId: number): void {
  if (s.phase !== 'nope') throw new Error('not in a nope window')
  const i = p.hand.findIndex((c) => c.id === cardId && c.kind === 'nope')
  if (i < 0) throw new Error('nope card not in hand')
  s.discard.push(p.hand.splice(i, 1)[0])
  s.pending!.nopes++
  // The noper has had their say; you cannot nope your own nope. Everyone
  // else gets another chance to counter.
  s.pending!.passed = [p.id]
  s.awaiting = s.players
    .filter((q) => q.alive && q.id !== p.id)
    .map((q) => q.id)
}

function passNope(s: GameState, p: Player): void {
  if (s.phase !== 'nope' || !s.awaiting.includes(p.id)) {
    throw new Error(`player ${p.id} cannot pass now`)
  }
  s.pending!.passed.push(p.id)
  const alive = s.players.filter((q) => q.alive)
  if (alive.every((q) => s.pending!.passed.includes(q.id))) {
    resolvePending(s)
  } else {
    s.awaiting = alive
      .filter((q) => !s.pending!.passed.includes(q.id))
      .map((q) => q.id)
  }
}

export function applyAction(prev: GameState, action: Action): GameState {
  const s = structuredClone(prev)
  const p = player(s, action.player)
  switch (action.type) {
    case 'draw':
      draw(s, p)
      break
    case 'play':
      play(s, p, action)
      break
    case 'defuse':
      defuse(s, p, action.cardId, action.deckIndex)
      break
    case 'nope':
      nope(s, p, action.cardId)
      break
    case 'passNope':
      passNope(s, p)
      break
    case 'give':
      give(s, p, action.cardId)
      break
    case 'steal':
      steal(s, p, action.cardId)
      break
  }
  return s
}
