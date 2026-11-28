import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CorgiAvatar } from './CorgiAvatar'

describe('CorgiAvatar', () => {
  it('draws a portrait for each bot variant', () => {
    for (const variant of [1, 2, 3]) {
      const { container, unmount } = render(
        <CorgiAvatar variant={variant} />,
      )
      expect(
        container.querySelector(`svg[data-variant="${variant}"]`),
      ).toBeTruthy()
      unmount()
    }
  })
})