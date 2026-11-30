import type { Player } from '../engine/types'
import { HUMAN } from '../store/game-store'
import { CorgiAvatar } from './CorgiAvatar'
import type { TargetAction, Targeting } from './targeting'

const ACTION_LABEL: Record<TargetAction, string> = {
  pair: 'Pair',
  triple: 'Triple',
  favor: 'Puppy Eyes',
}

const displayName = (player: Player) =>
  player.id === HUMAN ? 'You' : player.name

export function TargetStrip({
  players,
  info,
}: {
  players: Player[]
  info: Targeting
}) {
  const actor = players.find((p) => p.id === info.actor)
  const target = players.find((p) => p.id === info.target)
  if (!actor || !target) return null

  const actorName = displayName(actor)
  const targetName = displayName(target)
  const label = `${actorName} ${
    actor.id === HUMAN ? 'target' : 'targets'
  } ${target.id === HUMAN ? 'you' : targetName} with ${
    ACTION_LABEL[info.action]
  }`

  return (
    <p className="target-strip" role="status" aria-label={label}>
      <span className="target-side">
        <span className="target-avatar">
          <CorgiAvatar variant={actor.id} />
        </span>
        <span className="target-name">{actorName}</span>
      </span>
      <span className="target-arrow" aria-hidden="true">
        →
      </span>
      <span className="target-action">{ACTION_LABEL[info.action]}</span>
      <span className="target-arrow" aria-hidden="true">
        →
      </span>
      <span className="target-side">
        <span className="target-avatar">
          <CorgiAvatar variant={target.id} />
        </span>
        <span className="target-name">{targetName}</span>
      </span>
    </p>
  )
}