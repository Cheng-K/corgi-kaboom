import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyAction } from '../engine/game'
import {
  emptyHand,
  inHand,
  moveTop,
  setup,
  strip,
  take,
} from '../engine/test-helpers'
import type { GameState } from '../engine/types'
import { useGameStore } from '../store/game-store'
import App from './App'

function show(state: GameState) {
  useGameStore.setState({ state, log: [] })
  render(<App />)
}

beforeEach(() => useGameStore.getState().reset())
afterEach(() => {
  vi.useRealTimers()
})

describe('Corgi Kaboom flat table', () => {
  it('starts a game with the chosen table size', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: '3 bots' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))

    expect(useGameStore.getState().state!.players).toHaveLength(4)
    expect(screen.getByText('Biscuit')).toBeTruthy()
    expect(screen.getByText('Mochi')).toBeTruthy()
    expect(screen.getByText('Waffles')).toBeTruthy()
    expect(screen.getByRole('status')).toBeTruthy()
  })

  it('draws by clicking the deck', () => {
    const s = setup(2, 11)
    moveTop(s, 'skip')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: /Draw from deck/ }))

    expect(useGameStore.getState().state!.players[0].hand).toHaveLength(9)
    expect(useGameStore.getState().state!.turn.player).toBe(1)
  })

  it('shows how many boom corgis are left in the deck', () => {
    const s = setup(2, 21)
    show(s)

    const booms = s.deck.filter((c) => c.kind === 'boom').length
    expect(booms).toBeGreaterThan(0)
    expect(screen.getByTestId('deck-booms').textContent).toBe(String(booms))
    expect(
      screen.getByRole('button', { name: /Draw from deck/ }).getAttribute(
        'aria-label',
      ),
    ).toContain(`${booms} boom corgis`)
  })

  it('plays a card by clicking it', () => {
    const s = setup(2, 12)
    take(s, 0, 'skip')
    show(s)

    fireEvent.click(screen.getAllByRole('button', { name: /^Nap/ })[0])

    const next = useGameStore.getState().state!
    expect(next.phase).toBe('nope')
    expect(next.awaiting).toEqual([1])
  })

  it('holds your played card until it lands', () => {
    vi.useFakeTimers()
    const s = setup(2, 81)
    strip(s, 0, 'skip')
    take(s, 0, 'skip')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: /^Nap/ }))

    expect(screen.getByRole('button', { name: /^Nap/ })).toBeTruthy()
    expect(screen.getByTestId('play-flight')).toBeTruthy()

    act(() => vi.advanceTimersByTime(450))

    expect(screen.queryByRole('button', { name: /^Nap/ })).toBeNull()
    expect(screen.queryByTestId('play-flight')).toBeNull()
  })

  it('leaves the discard pile alone until the played card lands', () => {
    vi.useFakeTimers()
    const s = setup(2, 82)
    strip(s, 0, 'skip')
    take(s, 0, 'skip')
    s.discard.push({ id: 900, kind: 'defuse' })
    show(s)

    fireEvent.click(screen.getByRole('button', { name: /^Nap/ }))

    const pile = screen.getByTestId('discard-slot')
    expect(within(pile).getByText('Treat')).toBeTruthy()
    expect(within(pile).queryByText('Nap')).toBeNull()

    act(() => vi.advanceTimersByTime(450))

    expect(within(pile).getByText('Nap')).toBeTruthy()
  })

  it('stacks repeated actions and plays one copy per click', () => {
    vi.useFakeTimers()
    const s = setup(2, 15)
    strip(s, 0, 'skip')
    take(s, 0, 'skip')
    take(s, 0, 'skip')
    show(s)

    const stack = screen.getByRole('button', { name: /^Nap/ })
    expect(stack.textContent).toContain('×2')

    fireEvent.click(stack)

    expect(
      useGameStore
        .getState()
        .state!.players[0].hand.filter((c) => c.kind === 'skip'),
    ).toHaveLength(1)

    act(() => vi.advanceTimersByTime(450))

    const remaining = screen.getByRole('button', { name: /^Nap/ })
    expect(remaining.textContent).not.toContain('×2')
  })

  it('runs the turn cycle from you through every bot and back', () => {
    useGameStore.getState().start(4, 8)
    show(useGameStore.getState().state!)

    const edges = screen
      .getAllByTestId('turn-arrow')
      .map((arrow) => arrow.getAttribute('data-edge'))
    expect(edges).toEqual([
      'from-you',
      'between',
      'between',
      'to-you',
    ])
    expect(
      screen.getByRole('group', {
        name: 'Turn order: You, Biscuit, Mochi, Waffles, back to you',
      }),
    ).toBeTruthy()
  })

  it('shows direct hints, opponent tiles, arrows and no log', () => {
    useGameStore.getState().start(3, 8)
    const s = useGameStore.getState().state!
    s.turn = { player: 1, left: 1 }
    s.awaiting = [1]
    show(s)

    expect(screen.getByText(/Biscuit is thinking/)).toBeTruthy()
    expect(screen.getAllByTestId('turn-arrow')).toHaveLength(4)
    expect(screen.getByTestId('burst-1')).toBeTruthy()
    expect(screen.queryByLabelText('Game log')).toBeNull()
  })

  it('shows the game over screen when you explode without a Treat', () => {
    vi.useFakeTimers()
    const s = setup(2, 13)
    moveTop(s, 'boom')
    strip(s, 0, 'defuse')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: /Draw from deck/ }))
    expect(screen.queryByText(/P1 wins/)).toBeNull()

    act(() => vi.advanceTimersByTime(2400))

    expect(screen.getByText(/P1 wins/)).toBeTruthy()
    expect(screen.getByText(/Game over/)).toBeTruthy()
  })

  it('hides the Boom Corgi after clicking a Treat and a deck marker', () => {
    const s = setup(2, 14)
    moveTop(s, 'boom')
    show(applyAction(s, { type: 'draw', player: 0 }))

    fireEvent.click(screen.getAllByRole('button', { name: 'Treat' })[0])
    expect(screen.getByText(/marker on the deck/i)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Hide Boom on top' }))

    const next = useGameStore.getState().state!
    expect(next.deck.at(-1)!.kind).toBe('boom')
    expect(next.exploding).toBeNull()
  })

  it('nopes a bot card by clicking the Bork! card', () => {
    const s = setup(2, 3)
    s.turn = { player: 1, left: 1 }
    s.phase = 'play'
    s.awaiting = [1]
    take(s, 1, 'skip')
    take(s, 0, 'nope')
    const nap = inHand(s, 1, 'skip')
    const noped = applyAction(s, {
      type: 'play',
      player: 1,
      cardIds: [nap.id],
    })
    show(noped)

    fireEvent.click(screen.getAllByRole('button', { name: /^Bork!/ })[0])

    expect(useGameStore.getState().state!.pending!.nopes).toBe(1)
  })

  it('counts down the Bork! window and auto-passes at zero', () => {
    vi.useFakeTimers()
    const s = setup(2, 61)
    s.turn = { player: 1, left: 1 }
    s.phase = 'play'
    s.awaiting = [1]
    take(s, 1, 'skip')
    take(s, 0, 'nope')
    const nap = inHand(s, 1, 'skip')
    show(applyAction(s, { type: 'play', player: 1, cardIds: [nap.id] }))

    expect(screen.getByTestId('countdown-seconds').textContent).toBe('10s')
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.getByTestId('countdown-seconds').textContent).toBe('9s')

    act(() => vi.advanceTimersByTime(9100))

    const next = useGameStore.getState().state!
    expect(next.pending).toBeNull()
    expect(next.phase).toBe('play')
    expect(screen.queryByTestId('countdown-seconds')).toBeNull()
  })

  it('auto-defuses when the Treat prompt times out', () => {
    vi.useFakeTimers()
    const s = setup(2, 62)
    moveTop(s, 'boom')
    show(applyAction(s, { type: 'draw', player: 0 }))

    expect(screen.getByTestId('countdown-seconds')).toBeTruthy()
    act(() => vi.advanceTimersByTime(10_050))

    const next = useGameStore.getState().state!
    expect(next.exploding).toBeNull()
    expect(next.deck.some((c) => c.kind === 'boom')).toBe(true)
    expect(screen.queryByTestId('countdown-seconds')).toBeNull()
  })

  it('auto-gives when the Puppy Eyes prompt times out', () => {
    vi.useFakeTimers()
    const s = setup(2, 63)
    s.phase = 'give'
    s.giveTo = 1
    s.awaiting = [0]
    s.turn = { player: 1, left: 1 }
    const before = s.players[1].hand.length
    show(s)

    act(() => vi.advanceTimersByTime(10_050))

    expect(useGameStore.getState().state!.players[1].hand).toHaveLength(
      before + 1,
    )
  })

  it('does not time target selection', () => {
    const s = setup(2, 64)
    emptyHand(s, 0)
    take(s, 0, 'pembroke')
    take(s, 0, 'pembroke')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: /^Pembroke/ }))

    expect(
      screen.getByRole('dialog', { name: 'Choose a target' }),
    ).toBeTruthy()
    expect(screen.queryByTestId('countdown-seconds')).toBeNull()
  })

  it('stacks breed cards and targets through the popup', () => {
    const s = setup(2, 21)
    emptyHand(s, 0)
    take(s, 0, 'pembroke')
    take(s, 0, 'pembroke')
    show(s)

    const stack = screen.getByRole('button', { name: /^Pembroke/ })
    expect(stack.textContent).toContain('×2')

    fireEvent.click(stack)
    fireEvent.click(
      within(
        screen.getByRole('dialog', { name: 'Choose a target' }),
      ).getByRole('button', { name: /Target P1/ }),
    )

    expect(useGameStore.getState().state!.pending!.action.target).toBe(1)
  })

  it('lets you pick a hidden card when your pair resolves', () => {
    vi.useFakeTimers()
    const s = setup(2, 61)
    emptyHand(s, 0)
    strip(s, 1, 'nope')
    take(s, 0, 'pembroke')
    take(s, 0, 'pembroke')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: /^Pembroke/ }))
    fireEvent.click(
      within(
        screen.getByRole('dialog', { name: 'Choose a target' }),
      ).getByRole('button', { name: /Target P1/ }),
    )

    act(() => vi.advanceTimersByTime(500))
    act(() => vi.advanceTimersByTime(700))

    const dialog = screen.getByRole('dialog', { name: 'Steal a card' })
    expect(within(dialog).queryByText('Pembroke')).toBeNull()
    expect(screen.queryByTestId('countdown-seconds')).toBeNull()
    expect(
      within(dialog).queryByRole('button', { name: 'Close combo' }),
    ).toBeNull()

    const victim = useGameStore.getState().state!.players[1].hand
    const chosen = victim[1]
    fireEvent.click(
      within(dialog).getByRole('button', { name: /hidden card 2/ }),
    )

    const next = useGameStore.getState().state!
    expect(next.players[0].hand).toContainEqual(chosen)
    expect(next.players[1].hand).not.toContainEqual(chosen)
    expect(screen.queryByRole('dialog', { name: 'Steal a card' })).toBeNull()
  })

  it('offers every legal combo in the breed popup', () => {
    const s = setup(2, 22)
    emptyHand(s, 0)
    for (let i = 0; i < 3; i++) take(s, 0, 'pembroke')
    for (const breed of [
      'cardigan',
      'fluffy',
      'sable',
      'tricolor',
    ] as const) {
      take(s, 0, breed)
    }
    show(s)

    fireEvent.click(screen.getByRole('button', { name: /^Pembroke/ }))

    const dialog = screen.getByRole('dialog', { name: 'Breed combo' })
    expect(
      within(dialog).getByRole('button', { name: /^Pair/ }),
    ).toBeTruthy()
    expect(
      within(dialog).getByRole('button', { name: /^Triple/ }),
    ).toBeTruthy()
    expect(
      within(dialog).getByRole('button', { name: /^Rainbow/ }),
    ).toBeTruthy()
  })

  it('names a triple breed inside the popup', () => {
    const s = setup(2, 23)
    emptyHand(s, 0)
    for (let i = 0; i < 3; i++) take(s, 0, 'fluffy')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: /^Fluffy/ }))
    fireEvent.click(
      within(
        screen.getByRole('dialog', { name: 'Breed combo' }),
      ).getByRole('button', { name: /^Triple/ }),
    )
    fireEvent.click(
      within(
        screen.getByRole('dialog', { name: 'Choose a target' }),
      ).getByRole('button', { name: /Target P1/ }),
    )
    fireEvent.click(
      within(
        screen.getByRole('dialog', { name: 'Name a breed' }),
      ).getByRole('button', { name: 'Name Fluffy' }),
    )

    expect(useGameStore.getState().state!.pending!.action).toMatchObject({
      namedKind: 'fluffy',
      target: 1,
    })
  })

  it('takes a discard card from the rainbow popup', () => {
    const s = setup(2, 24)
    emptyHand(s, 0)
    for (const breed of [
      'pembroke',
      'cardigan',
      'fluffy',
      'sable',
      'tricolor',
    ] as const) {
      take(s, 0, breed)
    }
    s.discard.push({ id: 900, kind: 'defuse' })
    show(s)

    fireEvent.click(screen.getByRole('button', { name: /^Pembroke/ }))

    const dialog = screen.getByRole('dialog', {
      name: 'Take from the discard',
    })
    const treats = within(dialog).getAllByRole('button', {
      name: 'Take Treat',
    })
    fireEvent.click(treats[treats.length - 1])

    expect(
      useGameStore.getState().state!.pending!.action.discardCardId,
    ).toBe(900)
  })

  it('targets Puppy Eyes through the popup', () => {
    const s = setup(2, 25)
    emptyHand(s, 0)
    take(s, 0, 'favor')
    show(s)

    fireEvent.click(
      screen.getByRole('button', { name: /^Puppy Eyes/ }),
    )
    fireEvent.click(
      within(
        screen.getByRole('dialog', { name: 'Choose a target' }),
      ).getByRole('button', { name: /Target P1/ }),
    )

    expect(useGameStore.getState().state!.pending!.action).toMatchObject({
      target: 1,
    })
  })

  it('shows who a bot targets and rings the tile', () => {
    const s = setup(3, 30)
    s.turn = { player: 1, left: 1 }
    s.phase = 'play'
    s.awaiting = [1]
    emptyHand(s, 1)
    const ids = [
      take(s, 1, 'pembroke').id,
      take(s, 1, 'pembroke').id,
    ]
    show(
      applyAction(s, {
        type: 'play',
        player: 1,
        cardIds: ids,
        target: 2,
      }),
    )

    expect(screen.getByLabelText('P1 targets P2 with Pair')).toBeTruthy()
    const target = useGameStore.getState().state!.players[2]
    expect(
      screen
        .getByLabelText(`P2, ${target.hand.length} cards`)
        .classList.contains('targeted'),
    ).toBe(true)
  })

  it('shows your own targeting in the strip', () => {
    vi.useFakeTimers()
    const s = setup(2, 31)
    emptyHand(s, 0)
    take(s, 0, 'pembroke')
    take(s, 0, 'pembroke')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: /^Pembroke/ }))
    fireEvent.click(
      within(
        screen.getByRole('dialog', { name: 'Choose a target' }),
      ).getByRole('button', { name: /Target P1/ }),
    )

    act(() => vi.advanceTimersByTime(450))
    expect(screen.getByLabelText('You target P1 with Pair')).toBeTruthy()
  })

  it('explains when a breed stack cannot make a combo', () => {
    const s = setup(2, 26)
    emptyHand(s, 0)
    take(s, 0, 'pembroke')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: /^Pembroke/ }))

    expect(
      screen.getByText(/Need 2 of the same breed/i),
    ).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('gives a card by clicking it when a favor is pending', () => {
    const s = setup(2, 31)
    s.phase = 'give'
    s.giveTo = 1
    s.awaiting = [0]
    s.turn = { player: 1, left: 1 }
    take(s, 0, 'skip')
    const before = s.players[1].hand.length
    show(s)

    fireEvent.click(screen.getAllByRole('button', { name: /^Nap/ })[0])

    expect(useGameStore.getState().state!.players[1].hand).toHaveLength(
      before + 1,
    )
  })

  it('does not add the card to your hand until the reveal ends', () => {
    vi.useFakeTimers()
    const s = setup(2, 75)
    strip(s, 0, 'skip')
    moveTop(s, 'skip')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: /Draw from deck/ }))
    expect(screen.queryByRole('button', { name: /^Nap/ })).toBeNull()

    act(() => vi.advanceTimersByTime(2400))

    expect(screen.getByRole('button', { name: /^Nap/ })).toBeTruthy()
  })

  it('holds opponent hand counts until the reveal ends', () => {
    vi.useFakeTimers()
    const s = setup(2, 76)
    s.turn = { player: 1, left: 1 }
    s.phase = 'play'
    s.awaiting = [1]
    for (const breed of [
      'pembroke',
      'cardigan',
      'fluffy',
      'sable',
      'tricolor',
    ] as const) {
      strip(s, 1, breed)
    }
    moveTop(s, 'skip')
    const before = s.players[1].hand.length
    show(s)

    act(() => vi.advanceTimersByTime(700))
    expect(
      screen.getByLabelText(`P1, ${before} cards`),
    ).toBeTruthy()

    act(() => vi.advanceTimersByTime(1400))
    expect(
      screen.getByLabelText(`P1, ${before + 1} cards`),
    ).toBeTruthy()
  })

  it('reveals your drawn card at the table before resuming', () => {
    vi.useFakeTimers()
    const s = setup(2, 71)
    moveTop(s, 'skip')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: /Draw from deck/ }))
    const stage = screen.getByTestId('draw-stage')
    expect(within(stage).queryByText('Nap')).toBeNull()

    act(() => vi.advanceTimersByTime(1100))
    expect(within(stage).getByText('Nap')).toBeTruthy()

    act(() => vi.advanceTimersByTime(1400))
    expect(screen.queryByTestId('draw-stage')).toBeNull()
  })

  it('keeps a bot draw hidden unless it is a Boom Corgi', () => {
    vi.useFakeTimers()
    const s = setup(2, 72)
    s.turn = { player: 1, left: 1 }
    s.phase = 'play'
    s.awaiting = [1]
    for (const breed of [
      'pembroke',
      'cardigan',
      'fluffy',
      'sable',
      'tricolor',
    ] as const) {
      strip(s, 1, breed)
    }
    moveTop(s, 'skip')
    show(s)

    act(() => vi.advanceTimersByTime(700))
    expect(screen.getByText(/P1 drew a card/)).toBeTruthy()
    const stage = screen.getByTestId('draw-stage')
    expect(within(stage).queryByText('Nap')).toBeNull()

    act(() => vi.advanceTimersByTime(1400))
    expect(screen.queryByTestId('draw-stage')).toBeNull()
  })

  it('waits for the Boom reveal before starting the Treat countdown', () => {
    vi.useFakeTimers()
    const s = setup(2, 73)
    moveTop(s, 'boom')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: /Draw from deck/ }))
    expect(screen.queryByTestId('countdown-seconds')).toBeNull()

    act(() => vi.advanceTimersByTime(2400))
    expect(screen.getByTestId('countdown-seconds').textContent).toBe('10s')

    act(() => vi.advanceTimersByTime(10_050))
    expect(useGameStore.getState().state!.exploding).toBeNull()
  })

  it('shows a card guide on hover and keyboard focus', () => {
    const s = setup(2, 16)
    strip(s, 0, 'skip')
    take(s, 0, 'skip')
    show(s)

    const nap = screen.getByRole('button', { name: /^Nap/ })
    expect(nap.getAttribute('title')).toBeNull()

    fireEvent.mouseEnter(nap)
    expect(screen.getByRole('tooltip').textContent).toMatch(
      /End your turn without drawing/,
    )

    fireEvent.mouseLeave(nap)
    expect(screen.queryByRole('tooltip')).toBeNull()

    fireEvent.focus(nap)
    expect(screen.getByRole('tooltip')).toBeTruthy()
  })

  it('lets touch users inspect a card before playing it', () => {
    const s = setup(2, 17)
    strip(s, 0, 'skip')
    take(s, 0, 'skip')
    show(s)

    const nap = screen.getByRole('button', { name: /^Nap/ })
    fireEvent.pointerDown(nap, { pointerType: 'touch' })
    fireEvent.click(nap, { detail: 1 })

    expect(useGameStore.getState().state!.phase).toBe('play')
    expect(screen.getByRole('tooltip')).toBeTruthy()

    fireEvent.pointerDown(nap, { pointerType: 'touch' })
    fireEvent.click(nap, { detail: 1 })

    expect(useGameStore.getState().state!.phase).toBe('nope')
  })

  it('shows the Sniff peek after one bot step', () => {
    vi.useFakeTimers()
    const s = setup(3, 97)
    strip(s, 0, 'future')
    take(s, 0, 'future')
    show(s)

    fireEvent.click(screen.getByRole('button', { name: /^Sniff/ }))

    act(() => vi.advanceTimersByTime(420))
    act(() => vi.advanceTimersByTime(649))
    expect(screen.queryByLabelText('Sniff peek')).toBeNull()

    act(() => vi.advanceTimersByTime(1))
    expect(screen.getByLabelText('Sniff peek')).toBeTruthy()
  })

  it('dismisses the Sniff peek by clicking it', () => {
    const s = setup(2, 41)
    s.peek = { player: 0, cards: s.deck.slice(-3) }
    show(s)

    expect(screen.getByText(/top three cards/)).toBeTruthy()
    fireEvent.click(screen.getByLabelText('Sniff peek'))
    expect(screen.queryByText(/top three cards/)).toBeNull()
  })

  it('lets a bot take its turn after a delay', () => {
    vi.useFakeTimers()
    const s = setup(2, 51)
    s.turn = { player: 1, left: 1 }
    s.phase = 'play'
    s.awaiting = [1]
    for (const breed of [
      'pembroke',
      'cardigan',
      'fluffy',
      'sable',
      'tricolor',
    ] as const) {
      strip(s, 1, breed)
    }
    moveTop(s, 'skip')
    show(s)

    act(() => vi.advanceTimersByTime(700))

    expect(useGameStore.getState().state!.turn.player).toBe(0)
    expect(useGameStore.getState().log.at(-1)).toBe('P1 drew a card')
  })
})