import { useEffect, useRef } from 'react'
import { cardName } from '../engine/cards'
import { BREEDS } from '../engine/game'
import type { CardKind, GameState } from '../engine/types'
import { HUMAN } from '../store/game-store'
import { CardArt } from './CardArt'
import { CardFace } from './CardFace'
import { CorgiAvatar } from './CorgiAvatar'
import { comboOptions } from './interaction'
import type { ComboChoice, Interaction } from './interaction'

interface Props {
  state: GameState
  ui: Interaction
  onCombo: (combo: ComboChoice) => void
  onTarget: (playerId: number) => void
  onName: (breed: CardKind) => void
  onDiscard: (cardId: number) => void
  onSteal: (cardId: number) => void
  onCancel: () => void
}

const COMBO_COPY: Record<
  ComboChoice,
  { cards: number; title: string; effect: string }
> = {
  pair: { cards: 2, title: 'Pair', effect: 'Steal a random card' },
  triple: { cards: 3, title: 'Triple', effect: 'Name a card and steal it' },
  rainbow: {
    cards: 5,
    title: 'Rainbow',
    effect: 'Take any card from the discard',
  },
}

export function ComboPopup({
  state,
  ui,
  onCombo,
  onTarget,
  onName,
  onDiscard,
  onSteal,
  onCancel,
}: Props) {
  const layer = useRef<HTMLDivElement>(null)
  const victim =
    state.stealFrom === null
      ? null
      : state.players.find((p) => p.id === state.stealFrom) ?? null
  const stealing =
    state.phase === 'steal' &&
    state.awaiting.includes(HUMAN) &&
    victim !== null
  const open =
    stealing ||
    ui.mode === 'breed' ||
    ui.mode === 'combo' ||
    ui.mode === 'name' ||
    ui.mode === 'favor'

  useEffect(() => {
    if (!open || stealing) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, stealing, onCancel])

  useEffect(() => {
    if (!open) return
    layer.current?.querySelector<HTMLButtonElement>('button')?.focus()
  }, [open, ui, stealing])

  if (!open) return null

  const me = state.players.find((p) => p.id === HUMAN)
  if (!me) return null
  const targets = state.players.filter(
    (p) => p.alive && p.id !== HUMAN && p.hand.length > 0,
  )

  let label = ''
  let title = ''
  let body = null

  if (stealing) {
    label = 'Steal a card'
    title = `Steal from ${victim.name}`
    body = (
      <>
        <p className="popup-lede">Pick a hidden card.</p>
        <div className="popup-steal">
          {victim.hand.map((card, i) => (
            <button
              key={card.id}
              aria-label={`Steal hidden card ${i + 1} of ${
                victim.hand.length
              } from ${victim.name}`}
              onClick={() => onSteal(card.id)}
            >
              <span className="card-back" aria-hidden="true">
                <CardArt kind="boom" />
              </span>
            </button>
          ))}
        </div>
      </>
    )
  } else if (ui.mode === 'breed') {
    const options = comboOptions(me.hand, ui.breed)
    if (options.length < 2) return null
    label = 'Breed combo'
    title = `${cardName(ui.breed)} combo`
    body = (
      <div className="combo-options">
        {options.map((option) => {
          const copy = COMBO_COPY[option.combo]
          return (
            <button
              key={option.combo}
              className="combo-option"
              aria-label={`${copy.title} (${copy.cards} cards)`}
              onClick={() => onCombo(option.combo)}
            >
              <span className="combo-cards" aria-hidden="true">
                {option.combo === 'rainbow' ? (
                  BREEDS.map((breed) => (
                    <CardFace key={breed} kind={breed} />
                  ))
                ) : (
                  <CardFace kind={ui.breed} count={copy.cards} />
                )}
              </span>
              <span className="combo-copy">
                <strong>{copy.title}</strong>
                <small>{copy.effect}</small>
              </span>
            </button>
          )
        })}
      </div>
    )
  } else if (ui.mode === 'combo' && ui.combo === 'rainbow') {
    label = 'Take from the discard'
    title = 'Take from the discard'
    body = (
      <div className="popup-discard">
        {state.discard.map((card) => (
          <button
            key={card.id}
            aria-label={`Take ${cardName(card.kind)}`}
            onClick={() => onDiscard(card.id)}
          >
            <CardFace kind={card.kind} />
          </button>
        ))}
      </div>
    )
  } else if (
    ui.mode === 'favor' ||
    (ui.mode === 'combo' && ui.combo !== 'rainbow')
  ) {
    label = 'Choose a target'
    const copy =
      ui.mode === 'combo' ? COMBO_COPY[ui.combo].title : 'Puppy Eyes'
    title = copy
    body = targets.length === 0 ? (
      <p className="popup-empty">No corgi has cards to steal.</p>
    ) : (
      <div className="popup-targets">
        {targets.map((player) => (
          <button
            key={player.id}
            className="popup-target"
            aria-label={`Target ${player.name}, ${player.hand.length} cards`}
            onClick={() => onTarget(player.id)}
          >
            <span className="opponent-avatar">
              <CorgiAvatar variant={player.id} />
            </span>
            <span className="popup-target-name">{player.name}</span>
            <span className="popup-target-count">
              {player.hand.length} cards
            </span>
          </button>
        ))}
      </div>
    )
  } else if (ui.mode === 'name') {
    label = 'Name a breed'
    title = 'Name a breed'
    body = (
      <div className="popup-breeds">
        {BREEDS.map((breed) => (
          <button
            key={breed}
            aria-label={`Name ${cardName(breed)}`}
            onClick={() => onName(breed)}
          >
            <CardFace kind={breed} />
          </button>
        ))}
      </div>
    )
  }

  return (
    <div ref={layer}>
      <section className="combo-popup" role="dialog" aria-label={label}>
        <header>
          <h2>{title}</h2>
          {!stealing && (
            <button
              type="button"
              className="popup-close"
              aria-label="Close combo"
              onClick={onCancel}
            >
              ×
            </button>
          )}
        </header>
        {ui.mode === 'breed' && (
          <p className="popup-lede">Pick the combo to play.</p>
        )}
        {body}
      </section>
    </div>
  )
}