import { cardName } from '../engine/cards'
import type { CardKind } from '../engine/types'
import { CardArt } from './CardArt'

export function CardFace({
  kind,
  count,
}: {
  kind: CardKind
  count?: number
}) {
  return (
    <span className={`card-face kind-${kind}`}>
      <CardArt kind={kind} />
      <span className="card-name">{cardName(kind)}</span>
      {count !== undefined && count > 1 && (
        <span className="badge">×{count}</span>
      )}
    </span>
  )
}