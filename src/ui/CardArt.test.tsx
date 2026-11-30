import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CARD_NAMES } from '../engine/cards'
import type { CardKind } from '../engine/types'
import { CardArt } from './CardArt'

const kinds = Object.keys(CARD_NAMES) as CardKind[]

describe('CardArt', () => {
  it('draws a distinct icon for every card kind', () => {
    for (const kind of kinds) {
      const { container, unmount } = render(<CardArt kind={kind} />)
      expect(
        container.querySelector(`svg[data-kind="${kind}"]`),
      ).toBeTruthy()
      unmount()
    }
  })
})