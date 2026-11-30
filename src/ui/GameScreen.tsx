import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { cardName } from '../engine/cards'
import { BREEDS } from '../engine/game'
import type { CardKind, GameState, Player } from '../engine/types'
import {
  BOT_DELAY_MS,
  HUMAN,
  hasBotMove,
  useGameStore,
} from '../store/game-store'
import { CardArt } from './CardArt'
import { CardFace } from './CardFace'
import { CardTooltip } from './CardTooltip'
import { ComboPopup } from './ComboPopup'
import { CorgiAvatar } from './CorgiAvatar'
import { DrawReveal } from './DrawReveal'
import { handStacks } from './hand'
import { IDLE, click, hint, selectedIds } from './interaction'
import type { ClickTarget, Interaction } from './interaction'
import { PlayFlight } from './PlayFlight'
import { TargetStrip } from './TargetStrip'
import { targetingInfo } from './targeting'
import { PROMPT_TIMEOUT_MS, promptKey, timeoutAction } from './timeout'

interface Tip {
  kind: CardKind
  cardId: number
  rect: DOMRect
  touch: boolean
}

function PromptCountdown({ onExpire }: { onExpire: () => void }) {
  const [remaining, setRemaining] = useState(PROMPT_TIMEOUT_MS)

  useEffect(() => {
    const end = Date.now() + PROMPT_TIMEOUT_MS
    const timer = setInterval(() => {
      const left = Math.max(0, end - Date.now())
      setRemaining(left)
      if (left === 0) {
        clearInterval(timer)
        onExpire()
      }
    }, 100)
    return () => clearInterval(timer)
  }, [onExpire])

  return (
    <>
      <span
        className="countdown-seconds"
        data-testid="countdown-seconds"
        aria-hidden="true"
      >
        {Math.ceil(remaining / 1000)}s
      </span>
      <span className="countdown-track" aria-hidden="true">
        <span
          className="countdown-bar"
          data-testid="countdown-bar"
          style={{ width: `${(remaining / PROMPT_TIMEOUT_MS) * 100}%` }}
        />
      </span>
    </>
  )
}

type ArrowEdge = 'from-you' | 'between' | 'to-you'

const ARROW_PATH: Record<ArrowEdge, string> = {
  'from-you': 'M5 15C5 6 14 2 27 4',
  between: 'M3 9C10 4 22 4 29 9',
  'to-you': 'M5 4C22 2 27 6 27 14',
}

function TurnArrow({ edge }: { edge: ArrowEdge }) {
  const marker = `turn-head-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  return (
    <svg
      viewBox="0 0 32 16"
      className={`turn-arrow ${edge}`}
      data-testid="turn-arrow"
      data-edge={edge}
      aria-hidden="true"
    >
      <defs>
        <marker
          id={marker}
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="8"
          markerHeight="8"
          markerUnits="userSpaceOnUse"
          orient="auto"
        >
          <path d="M0 0 8 4 0 8Z" fill="currentColor" />
        </marker>
      </defs>
      <path
        d={ARROW_PATH[edge]}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        markerEnd={`url(#${marker})`}
      />
    </svg>
  )
}

function Starburst({ playerId }: { playerId: number }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className="burst"
      data-testid={`burst-${playerId}`}
      aria-hidden="true"
    >
      <polygon
        points="50,2 58,30 84,12 72,40 98,50 72,60 84,88 58,70 50,98 42,70 16,88 28,60 2,50 28,40 16,12 42,30"
        fill="#f2c14e"
      />
    </svg>
  )
}

function Opponent({
  player,
  active,
  targeted,
}: {
  player: Player
  active: boolean
  targeted: boolean
}) {
  const label = `${player.name}, ${
    player.alive ? `${player.hand.length} cards` : 'out'
  }`

  return (
    <div
      className={`opponent${active ? ' active' : ''}${
        player.alive ? '' : ' out'
      }${targeted ? ' targeted' : ''}`}
      data-player-id={player.id}
      aria-label={label}
    >
      {active && <Starburst playerId={player.id} />}
      <span className="opponent-avatar">
        <CorgiAvatar variant={player.id} />
      </span>
      <span className="opponent-name">{player.name}</span>
      <span className="opponent-count">
        {player.alive ? (
          <>
            <span className="mini-card" aria-hidden="true" />
            {player.hand.length}
          </>
        ) : (
          'out'
        )}
      </span>
    </div>
  )
}

export default function GameScreen() {
  const liveState = useGameStore((s) => s.state)!
  const act = useGameStore((s) => s.act)
  const botStep = useGameStore((s) => s.botStep)
  const reset = useGameStore((s) => s.reset)
  const draws = useGameStore((s) => s.draws)
  const shiftDraw = useGameStore((s) => s.shiftDraw)
  const plays = useGameStore((s) => s.plays)
  const shiftPlay = useGameStore((s) => s.shiftPlay)
  const [ui, setUi] = useState<Interaction>(IDLE)
  const [seenPeek, setSeenPeek] = useState<GameState['peek']>(null)
  const [showActions, setShowActions] = useState(false)
  const [tip, setTip] = useState<Tip | null>(null)
  const [notice, setNotice] = useState('')
  const pointerType = useRef('')

  const drawing = draws.length > 0
  const playing = plays.length > 0
  const busy = drawing || playing
  // Hold the table on the pre-event snapshot so hands and the discard pile
  // cannot move before the card lands.
  const state = draws[0]?.before ?? plays[0]?.before ?? liveState

  useEffect(() => {
    if (!hasBotMove(state) || busy) return
    const timer = setTimeout(botStep, BOT_DELAY_MS)
    return () => clearTimeout(timer)
  }, [state, botStep, busy])

  useEffect(() => {
    if (!tip?.touch) return
    const timer = setTimeout(() => setTip(null), 4000)
    return () => clearTimeout(timer)
  }, [tip])

  useEffect(() => {
    if (!tip) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setTip(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tip])

  const you = state.players.find((p) => p.id === HUMAN)!
  const name = (id: number) =>
    id === HUMAN ? 'You' : state.players.find((p) => p.id === id)!.name
  const yourTurn = state.phase === 'play' && state.turn.player === HUMAN
  const alive = state.players.filter((p) => p.alive)
  const bots = state.players.filter((p) => p.id !== HUMAN)
  const peek = state.peek?.player === HUMAN ? state.peek : null
  const nopeCard = you.hand.find((c) => c.kind === 'nope')
  const booms = state.deck.filter((c) => c.kind === 'boom').length
  const targeting = targetingInfo(state)

  const selected = new Set(selectedIds(ui))
  const chooseTarget =
    ui.mode === 'favor' ||
    (ui.mode === 'combo' && ui.combo !== 'rainbow')
  const nameBreed = ui.mode === 'name'
  const pickDiscard = ui.mode === 'combo' && ui.combo === 'rainbow'

  const hintText = hint(state, ui)
  const statusText =
    state.phase === 'over'
      ? 'Game over'
      : notice ||
        hintText ||
        (state.turn.player === HUMAN
          ? 'Your turn.'
          : `${name(state.turn.player)} is thinking…`)

  const handle = (target: ClickTarget) => {
    if (busy) return
    setTip(null)
    const result = click(state, ui, target)
    setUi(result.ui)
    setNotice(result.notice ?? '')
    if (result.action) act(result.action)
  }

  const showTip = (
    kind: CardKind,
    cardId: number,
    el: HTMLElement,
    touch = false,
  ) => {
    setTip({ kind, cardId, rect: el.getBoundingClientRect(), touch })
  }

  const hideTip = (cardId: number) => {
    setTip((current) =>
      current?.cardId === cardId && !current.touch ? null : current,
    )
  }

  const timed = promptKey(state)
  const expirePrompt = useCallback(() => {
    setTip(null)
    setNotice('')
    setUi(IDLE)
    const automatic = timeoutAction(
      useGameStore.getState().state!,
      HUMAN,
    )
    if (automatic) act(automatic)
  }, [act])

  const add = (label: string, target: ClickTarget, key = label) => (
    <button key={key} onClick={() => handle(target)}>
      {label}
    </button>
  )
  const actions: ReactNode[] = []
  if (state.phase === 'nope' && state.awaiting.includes(HUMAN)) {
    if (nopeCard) {
      actions.push(
        add('Bork! it', { kind: 'card', cardId: nopeCard.id }),
      )
    }
    actions.push(add('Pass', { kind: 'felt' }))
  }
  if (state.phase === 'defuse' && state.awaiting.includes(HUMAN)) {
    if (ui.mode === 'defuse') {
      actions.push(
        add('Hide on top', {
          kind: 'deckSlot',
          deckIndex: state.deck.length,
        }),
        add('Hide in the middle', {
          kind: 'deckSlot',
          deckIndex: Math.floor(state.deck.length / 2),
        }),
        add('Hide at the bottom', { kind: 'deckSlot', deckIndex: 0 }),
      )
    } else {
      const treat = you.hand.find((c) => c.kind === 'defuse')
      if (treat) {
        actions.push(
          add('Play Treat', { kind: 'card', cardId: treat.id }),
        )
      }
    }
  }
  if (yourTurn) {
    if (ui.mode === 'idle') {
      actions.push(add('Draw', { kind: 'deck' }))
    }
    if (chooseTarget) {
      for (const p of alive.filter(
        (p) => p.id !== HUMAN && p.hand.length > 0,
      )) {
        actions.push(
          add(
            `Target ${p.name}`,
            { kind: 'player', playerId: p.id },
            `target-${p.id}`,
          ),
        )
      }
    }
    if (nameBreed) {
      for (const breed of BREEDS) {
        actions.push(
          add(cardName(breed), { kind: 'breed', breed }, `breed-${breed}`),
        )
      }
    }
    if (pickDiscard) {
      for (const card of state.discard.slice(-5)) {
        actions.push(
          add(
            `Take ${cardName(card.kind)}`,
            { kind: 'discard', cardId: card.id },
            `take-${card.id}`,
          ),
        )
      }
    }
    if (ui.mode !== 'idle') {
      actions.push(add('Cancel', { kind: 'felt' }))
    }
  }
  if (peek && seenPeek !== peek) {
    actions.push(
      <button key="dismiss-peek" onClick={() => setSeenPeek(peek)}>
        Dismiss peek
      </button>,
    )
  }

  const stacks = handStacks(you.hand)

  return (
    <main className="game">
      <div className={`game-ui${drawing ? ' drawing' : ''}`} inert={busy}>
        <header className="game-header">
          <h1>Corgi Kaboom!</h1>
          <div className="header-actions">
            <button
              className="ghost"
              aria-expanded={showActions}
              onClick={() => setShowActions((open) => !open)}
            >
              Actions
            </button>
            <button className="ghost" onClick={reset}>
              New game
            </button>
          </div>
        </header>

        {showActions && (
          <div
            className="a11y-actions"
            role="group"
            aria-label="Accessible actions"
          >
            {actions.length > 0 ? actions : <p>No actions right now.</p>}
          </div>
        )}

        <div
          className="opponents"
          role="group"
          aria-label={`Turn order: You, ${bots
            .map((p) => p.name)
            .join(', ')}, back to you`}
        >
          <TurnArrow edge="from-you" />
          {bots.map((player, i) => (
            <Fragment key={player.id}>
              {i > 0 && <TurnArrow edge="between" />}
              <Opponent
                player={player}
                active={
                  state.phase !== 'over' &&
                  state.turn.player === player.id
                }
                targeted={targeting?.target === player.id}
              />
            </Fragment>
          ))}
          <TurnArrow edge="to-you" />
        </div>

        <div className="board">
          <div className="zone">
            <button
              className="deck"
              aria-label={`Draw from deck (${state.deck.length} cards, ${booms} boom corgis)`}
              onClick={() => handle({ kind: 'deck' })}
            >
              <span className="deck-back">
                <CardArt kind="boom" />
              </span>
              <span className="deck-count">×{state.deck.length}</span>
              <span className="deck-boom" data-testid="deck-booms">
                <CardArt kind="boom" />
                {booms}
              </span>
            </button>
            <span className="zone-label">Draw</span>
            {ui.mode === 'defuse' && (
              <div className="deck-slots">
                <button
                  aria-label="Hide Boom on top"
                  onClick={() =>
                    handle({
                      kind: 'deckSlot',
                      deckIndex: state.deck.length,
                    })
                  }
                >
                  Top
                </button>
                <button
                  aria-label="Hide Boom in the middle"
                  onClick={() =>
                    handle({
                      kind: 'deckSlot',
                      deckIndex: Math.floor(state.deck.length / 2),
                    })
                  }
                >
                  Middle
                </button>
                <button
                  aria-label="Hide Boom at the bottom"
                  onClick={() =>
                    handle({ kind: 'deckSlot', deckIndex: 0 })
                  }
                >
                  Bottom
                </button>
              </div>
            )}
          </div>

          <div className="zone">
            <div
              className="discard-slot"
              data-drop="discard"
              data-testid="discard-slot"
            >
              {state.discard.at(-1) ? (
                <div className="discard-top">
                  <CardFace kind={state.discard.at(-1)!.kind} />
                </div>
              ) : (
                <div className="discard-empty" aria-hidden="true" />
              )}
            </div>
            <span className="zone-label">Discard</span>
          </div>
        </div>

        {targeting && (
          <TargetStrip players={state.players} info={targeting} />
        )}

        <p className="status-pill" role="status">
          {statusText}
          {timed && !busy && (
            <PromptCountdown key={timed} onExpire={expirePrompt} />
          )}
        </p>

        {peek && seenPeek !== peek && (
          <section
            className="peek-overlay"
            aria-label="Sniff peek"
            onClick={() => setSeenPeek(peek)}
          >
            <p>Sniff — the top three cards. Click to dismiss.</p>
            <div className="peek">
              {peek.cards.map((c) => (
                <CardFace key={c.id} kind={c.kind} />
              ))}
            </div>
          </section>
        )}

        {state.phase === 'over' && (
          <section className="prompt overlay">
            <p>
              {state.winner === HUMAN
                ? 'You win! 🎉'
                : `${name(state.winner!)} wins.`}
            </p>
            <button onClick={reset}>Back to setup</button>
          </section>
        )}

        <section className="you" aria-label="Your hand">
          <div className="hand-fan" data-hand="0">
            {stacks.map((stack, i) => {
              const offset = i - (stacks.length - 1) / 2
              const cardId = stack.cardIds[0]
              const isSelected = stack.cardIds.some((id) => selected.has(id))
              return (
                <button
                  key={`${stack.kind}-${stack.cardIds[0]}`}
                  className={`card kind-${stack.kind} deal${
                    isSelected ? ' selected' : ''
                  }`}
                  data-card-ids={stack.cardIds.join(' ')}
                  style={
                    {
                      '--shift': offset,
                      '--dip': Math.abs(offset),
                      animationDelay: `${i * 40}ms`,
                    } as CSSProperties
                  }
                  onMouseEnter={(event) =>
                    showTip(stack.kind, cardId, event.currentTarget)
                  }
                  onMouseLeave={() => hideTip(cardId)}
                  onFocus={(event) => {
                    if (pointerType.current !== 'touch') {
                      showTip(stack.kind, cardId, event.currentTarget)
                    }
                  }}
                  onBlur={() => hideTip(cardId)}
                  onPointerDown={(event) => {
                    pointerType.current = event.pointerType
                  }}
                  onClick={(event) => {
                    if (
                      event.detail > 0 &&
                      pointerType.current === 'touch' &&
                      tip?.cardId !== cardId
                    ) {
                      showTip(
                        stack.kind,
                        cardId,
                        event.currentTarget,
                        true,
                      )
                      return
                    }
                    handle({ kind: 'card', cardId })
                  }}
                  aria-pressed={isSelected}
                  aria-describedby={
                    tip?.cardId === cardId ? 'card-tooltip' : undefined
                  }
                >
                  <CardFace
                    kind={stack.kind}
                    count={stack.cardIds.length}
                  />
                </button>
              )
            })}
          </div>
        </section>

        {!busy && (
          <ComboPopup
            state={state}
            ui={ui}
            onCombo={(combo) => handle({ kind: 'combo', combo })}
            onTarget={(playerId) => handle({ kind: 'player', playerId })}
            onName={(breed) => handle({ kind: 'breed', breed })}
            onDiscard={(cardId) => handle({ kind: 'discard', cardId })}
            onSteal={(cardId) => handle({ kind: 'stealCard', cardId })}
            onCancel={() => handle({ kind: 'felt' })}
          />
        )}

        {tip && <CardTooltip kind={tip.kind} anchor={tip.rect} />}
      </div>

      {drawing && (
        <DrawReveal
          key={draws[0].id}
          event={draws[0]}
          playerName={name(draws[0].player)}
          onDone={shiftDraw}
        />
      )}

      {playing && (
        <PlayFlight
          key={plays[0].id}
          event={plays[0]}
          onDone={shiftPlay}
        />
      )}
    </main>
  )
}