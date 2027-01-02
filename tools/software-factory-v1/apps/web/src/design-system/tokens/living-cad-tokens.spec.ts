import { describe, expect, it } from 'vitest'
import { LIVING_CAD_TOKENS } from './living-cad-tokens'

describe('LIVING_CAD_TOKENS', () => {
  it('sets the corner radius to 5px', () => {
    expect(LIVING_CAD_TOKENS.radiusPx).toBe(5)
  })
})
