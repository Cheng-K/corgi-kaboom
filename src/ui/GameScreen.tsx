import { useEffect, useState } from 'react'
import { CARD_TEXT, cardName } from '../engine/cards'
import { BREEDS } from '../engine/game'
import type { Card, CardKind, GameState } from '../engine/types'
import {
  BOT_DELAY_MS,
  HUMAN,
  hasBotMove,
  useGameStore,
} from '../store/game-store'

const SINGLES: CardKind[] = ['attack', 'skip', 'shuffle', 'future', 'favor']

type PendingPlay = {
  kind: 'favor' | 'pair' | 'triple' | 'rainbow'
  cardIds: number[]
  target?: number
  namedKind?: CardKind
}

function CardTile({ card }: { card: Card }) {
  return (
    <span className={`card kind-${card.kind}`} title={CARD_TEXT[card.kind]}>
      {cardName(card.kind)}
    </span>
  )
}

export default function GameScreen() {
  const state = useGameStore((s) => s.state)!
  const log = useGameStore((s) => s.log)
  const act = useGameStore((s) => s.act)
  const botStep = useGameStore((s) => s.botStep)
  const reset = useGameStore((s) => s.reset)
  const [pending, setPending] = useState<PendingPlay | null>(null)
  const [seenPeek, setSeenPeek] = useState<GameState['peek']>(null)

  useEffect(() => {
    if (!hasBotMove(state)) return
    const timer = setTimeout(botStep, BOT_DELAY_MS)
    return () => clearTimeout(timer)
  }, [state, botStep])

  const you = state.players.find((p) => p.id === HUMAN)!
  const name = (id: number) =>
    id === HUMAN ? 'You' : state.players.find((p) => p.id === id)!.name
  const yourTurn = state.phase === 'play' && state.turn.player === HUMAN
  const alive = state.players.filter((p) => p.alive)
  const peek = state.peek?.player === HUMAN ? state.peek : null

  const turnLabel =
    state.phase === 'over'
      ? 'Game over'
      : state.turn.player === HUMAN
        ? 'Your turn'
        : `${name(state.turn.player)}'s turn`

  const play = (
    cardIds: number[],
    extra: {
      target?: number
      namedKind?: CardKind
      discardCardId?: number
    } = {},
  ) => {
    act({ type: 'play', player: HUMAN, cardIds, ...extra })
    setPending(null)
  }

  const playSingle = (kind: CardKind) => {
    const card = you.hand.find((c) => c.kind === kind)!
    if (kind === 'favor') setPending({ kind: 'favor', cardIds: [card.id] })
    else play([card.id])
  }

  const singles = yourTurn
    ? SINGLES.filter((kind) => you.hand.some((c) => c.kind === kind))
    : []

  const combos: { label: string; start: () => void }[] = []
  if (yourTurn) {
    for (const breed of BREEDS) {
      const cards = you.hand.filter((c) => c.kind === breed)
      if (cards.length >= 2) {
        combos.push({
          label: `Pair of ${cardName(breed)}`,
          start: () =>
            setPending({
              kind: 'pair',
              cardIds: cards.slice(0, 2).map((c) => c.id),
            }),
        })
      }
      if (cards.length >= 3) {
        combos.push({
          label: `Triple of ${cardName(breed)}`,
          start: () =>
            setPending({
              kind: 'triple',
              cardIds: cards.slice(0, 3).map((c) => c.id),
            }),
        })
      }
    }
    const rainbow = BREEDS.map((b) => you.hand.find((c) => c.kind === b))
    if (rainbow.every((c) => c !== undefined)) {
      combos.push({
        label: 'Rainbow combo',
        start: () =>
          setPending({
            kind: 'rainbow',
            cardIds: rainbow.map((c) => c!.id),
          }),
      })
    }
  }

  const nopeCard = you.hand.find((c) => c.kind === 'nope')
  const pendingCard = state.pending
    ? state.discard.find((c) => c.id === state.pending!.action.cardIds[0])
    : undefined

  return (
    <main className="game">
      <header className="game-header">
        <div>
          <h1>Corgi Kaboom!</h1>
          <p className="status">{turnLabel}</p>
        </div>
        <button className="ghost" onClick={reset}>
          New game
        </button>
      </header>

      <div className="players">
        {state.players
          .filter((p) => p.id !== HUMAN)
          .map((p) => (
            <div
              key={p.id}
              className={[
                'seat',
                !p.alive && 'out',
                state.turn.player === p.id && state.phase !== 'over'
                  ? 'active'
                  : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <span className="seat-name">{p.name}</span>
              <span className="seat-hand">
                {p.alive ? `${p.hand.length} cards` : 'out'}
              </span>
              {state.phase === 'nope' && state.awaiting.includes(p.id) && (
                <span className="seat-note">deciding…</span>
              )}
            </div>
          ))}
      </div>

      <div className="piles">
        <span>Deck: {state.deck.length}</span>
        <span>
          Discard:{' '}
          {state.discard.at(-1)
            ? cardName(state.discard.at(-1)!.kind)
            : 'empty'}
        </span>
      </div>

      {pending && (
        <section className="prompt">
          {pending.kind === 'rainbow' ? (
            <>
              <p>Rainbow combo! Take a card from the discard pile.</p>
              <div className="choices">
                {state.discard.map((c) => (
                  <button
                    key={c.id}
                    onClick={() =>
                      play(pending.cardIds, { discardCardId: c.id })
                    }
                  >
                    {cardName(c.kind)}
                  </button>
                ))}
              </div>
            </>
          ) : pending.kind === 'triple' && pending.target !== undefined ? (
            <>
              <p>Name the breed you want from {name(pending.target)}.</p>
              <div className="choices">
                {BREEDS.map((b) => (
                  <button
                    key={b}
                    onClick={() =>
                      play(pending.cardIds, {
                        target: pending.target,
                        namedKind: b,
                      })
                    }
                  >
                    {cardName(b)}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <p>Choose a target.</p>
              <div className="choices">
                {alive
                  .filter((p) => p.id !== HUMAN)
                  .map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        if (pending.kind === 'triple') {
                          setPending({ ...pending, target: p.id })
                        } else {
                          play(pending.cardIds, { target: p.id })
                        }
                      }}
                    >
                      {name(p.id)}
                    </button>
                  ))}
              </div>
            </>
          )}
          <button className="ghost" onClick={() => setPending(null)}>
            Cancel
          </button>
        </section>
      )}

      {state.phase === 'nope' && state.awaiting.includes(HUMAN) && (
        <section className="prompt">
          <p>
            {state.pending!.action.player === HUMAN
              ? `Your ${pendingCard ? cardName(pendingCard.kind) : 'card'} was Bork!ed. Counter?`
              : `${name(state.pending!.action.player)} played ${
                  pendingCard ? cardName(pendingCard.kind) : 'a card'
                }. Bork! it?`}
          </p>
          <div className="choices">
            {nopeCard && (
              <button
                onClick={() =>
                  act({ type: 'nope', player: HUMAN, cardId: nopeCard.id })
                }
              >
                Bork! it
              </button>
            )}
            <button
              onClick={() => act({ type: 'passNope', player: HUMAN })}
            >
              Let it happen
            </button>
          </div>
        </section>
      )}

      {state.phase === 'defuse' && state.awaiting.includes(HUMAN) && (
        <section className="prompt">
          <p>You drew the Boom Corgi!</p>
          <p>Play a Treat. Hide the Boom Corgi where?</p>
          {/* shortcut: three coarse positions; add an exact index picker if players ask */}
          <div className="choices">
            <button
              onClick={() =>
                act({
                  type: 'defuse',
                  player: HUMAN,
                  cardId: you.hand.find((c) => c.kind === 'defuse')!.id,
                  deckIndex: state.deck.length,
                })
              }
            >
              Top
            </button>
            <button
              onClick={() =>
                act({
                  type: 'defuse',
                  player: HUMAN,
                  cardId: you.hand.find((c) => c.kind === 'defuse')!.id,
                  deckIndex: Math.floor(state.deck.length / 2),
                })
              }
            >
              Middle
            </button>
            <button
              onClick={() =>
                act({
                  type: 'defuse',
                  player: HUMAN,
                  cardId: you.hand.find((c) => c.kind === 'defuse')!.id,
                  deckIndex: 0,
                })
              }
            >
              Bottom
            </button>
          </div>
        </section>
      )}

      {state.phase === 'give' && state.awaiting.includes(HUMAN) && (
        <section className="prompt">
          <p>{name(state.giveTo!)} wants a card. Choose one to give.</p>
          <div className="choices">
            {you.hand.map((c) => (
              <button
                key={c.id}
                onClick={() =>
                  act({ type: 'give', player: HUMAN, cardId: c.id })
                }
              >
                Give {cardName(c.kind)}
              </button>
            ))}
          </div>
        </section>
      )}

      {peek && seenPeek !== peek && (
        <section className="prompt">
          <p>Sniff — the top three cards:</p>
          <div className="peek">
            {peek.cards.map((c) => (
              <CardTile key={c.id} card={c} />
            ))}
          </div>
          <button onClick={() => setSeenPeek(peek)}>Got it</button>
        </section>
      )}

      {state.phase === 'over' && (
        <section className="prompt">
          <p>
            {state.winner === HUMAN ? 'You win! 🎉' : `${name(state.winner!)} wins.`}
          </p>
          <button onClick={reset}>Back to setup</button>
        </section>
      )}

      {!you.alive && state.phase !== 'over' && (
        <section className="prompt">
          <p>You're out — watching the corgis finish.</p>
        </section>
      )}

      <section className="you">
        <h2>Your hand ({you.hand.length})</h2>
        {yourTurn && (
          <div className="actions">
            <button onClick={() => act({ type: 'draw', player: HUMAN })}>
              Draw a card
            </button>
            {singles.map((kind) => (
              <button key={kind} onClick={() => playSingle(kind)}>
                Play {cardName(kind)}
              </button>
            ))}
            {combos.map((combo) => (
              <button key={combo.label} onClick={combo.start}>
                {combo.label}
              </button>
            ))}
          </div>
        )}
        <div className="hand">
          {you.hand.map((c) => (
            <CardTile key={c.id} card={c} />
          ))}
        </div>
      </section>

      <ol className="log" aria-label="Game log">
        {log.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ol>
    </main>
  )
}