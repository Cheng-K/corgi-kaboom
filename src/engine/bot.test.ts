import { describe, expect, it } from 'vitest'
import { chooseBotAction } from './bot'
import { BREEDS, applyAction, createGame } from './game'
import {
  emptyHand,
  handOf,
  inHand,
  moveTop,
  passAll,
  setup,
  take,
} from './test-helpers'

function runBotGame(n: number, seed: number) {
  let s = createGame(
    Array.from({ length: n }, (_, i) => ({ id: i, name: `B${i}` })),
    seed,
  )
  let steps = 0
  while (s.phase !== 'over' && steps < 5000) {
    for (const id of [...s.awaiting]) {
      s = applyAction(s, chooseBotAction(s, id))
      steps++
      if (s.phase === 'over') break
    }
  }
  return { s, steps }
}

describe('chooseBotAction', () => {
  it('defuses instead of exploding', () => {
    let s = setup()
    moveTop(s, 'boom')
    s = applyAction(s, { type: 'draw', player: 0 })
    expect(s.phase).toBe('defuse')
    const a = chooseBotAction(s, 0)
    expect(a.type).toBe('defuse')
    s = applyAction(s, a)
    expect(s.players[0].alive).toBe(true)
    expect(s.phase).toBe('play')
  })

  it('gives up a breed card before a defuse', () => {
    let s = setup()
    take(s, 1, 'pembroke')
    const favor = inHand(s, 0, 'favor') ?? take(s, 0, 'favor')
    s = applyAction(s, { type: 'play', player: 0, cardIds: [favor.id], target: 1 })
    s = passAll(s)
    expect(s.phase).toBe('give')
    const a = chooseBotAction(s, 1)
    expect(a.type).toBe('give')
    if (a.type === 'give') {
      const given = handOf(s, 1).find((c) => c.id === a.cardId)!
      expect(given.kind).toBe('pembroke')
    }
  })

  it('nopes an attack aimed at it', () => {
    let s = setup()
    const attack = inHand(s, 0, 'attack') ?? take(s, 0, 'attack')
    take(s, 1, 'nope')
    s = applyAction(s, { type: 'play', player: 0, cardIds: [attack.id] })
    expect(s.phase).toBe('nope')
    const a = chooseBotAction(s, 1)
    expect(a.type).toBe('nope')
    expect(() => applyAction(s, a)).not.toThrow()
  })

  it('passes on actions that do not harm it', () => {
    let s = setup()
    const shuffle = inHand(s, 0, 'shuffle') ?? take(s, 0, 'shuffle')
    s = applyAction(s, { type: 'play', player: 0, cardIds: [shuffle.id] })
    const a = chooseBotAction(s, 1)
    expect(a.type).toBe('passNope')
  })

  it('plays a rainbow before a triple', () => {
    const s = setup()
    emptyHand(s, 0)
    for (const b of BREEDS) take(s, 0, b)
    take(s, 0, 'pembroke')
    take(s, 0, 'pembroke')
    const a = chooseBotAction(s, 0)
    expect(a.type).toBe('play')
    if (a.type === 'play') {
      expect(a.cardIds).toHaveLength(5)
      expect(a.discardCardId).toBeDefined()
    }
  })

  it('plays a triple before a pair', () => {
    const s = setup()
    emptyHand(s, 0)
    for (let i = 0; i < 3; i++) take(s, 0, 'pembroke')
    take(s, 0, 'fluffy')
    take(s, 0, 'fluffy')
    const a = chooseBotAction(s, 0)
    expect(a.type).toBe('play')
    if (a.type === 'play') {
      expect(a.cardIds).toHaveLength(3)
      expect(a.namedKind).toBe('pembroke')
      expect(a.target).toBe(1)
    }
  })

  it('picks a hidden card when its pair resolves', () => {
    let s = setup()
    s.turn = { player: 1, left: 1 }
    s.phase = 'play'
    s.awaiting = [1]
    emptyHand(s, 1)
    const ids = [take(s, 1, 'pembroke').id, take(s, 1, 'pembroke').id]
    const victimBefore = handOf(s, 0).length
    s = applyAction(s, {
      type: 'play',
      player: 1,
      cardIds: ids,
      target: 0,
    })
    s = passAll(s)
    expect(s.phase).toBe('steal')
    expect(s.awaiting).toEqual([1])

    const a = chooseBotAction(s, 1)
    expect(a.type).toBe('steal')
    const next = applyAction(s, a)
    expect(handOf(next, 0)).toHaveLength(victimBefore - 1)
    expect(next.phase).toBe('play')
  })

  it('returns a legal action in the play phase', () => {
    const s = setup()
    const a = chooseBotAction(s, 0)
    expect(['play', 'draw']).toContain(a.type)
    expect(() => applyAction(s, a)).not.toThrow()
  })
})

describe('full bot games', () => {
  it.each([2, 3, 4])('%ip game ends with exactly one survivor', (n) => {
    const { s, steps } = runBotGame(n, 42)
    expect(s.phase).toBe('over')
    expect(steps).toBeLessThan(5000)
    expect(s.players.filter((p) => p.alive)).toHaveLength(1)
    expect(s.winner).toBe(s.players.find((p) => p.alive)!.id)
  })

  it('is deterministic for the same seed', () => {
    const a = runBotGame(3, 1234)
    const b = runBotGame(3, 1234)
    expect(a.s.winner).toBe(b.s.winner)
    expect(a.steps).toBe(b.steps)
    expect(JSON.stringify(a.s)).toBe(JSON.stringify(b.s))
  })

  it('different seeds produce different games', () => {
    const a = runBotGame(3, 1)
    const b = runBotGame(3, 2)
    expect(JSON.stringify(a.s)).not.toBe(JSON.stringify(b.s))
  })
})
