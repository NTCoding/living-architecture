import { describe, expect, it } from 'vitest'
import { resolveBrowserStorage } from './local-factory-client'

describe('resolveBrowserStorage', () => {
  it('returns the localStorage of the browser when the browser has one', () => {
    expect(resolveBrowserStorage()).toBe(globalThis.localStorage)
  })
})
