import { describe, expect, it } from 'vitest'
import { gitBlobIdOf } from './git-blob-id'

describe('gitBlobIdOf', () => {
  it.each([
    { contents: '', id: 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391' },
    { contents: 'plan\n', id: '856cc8f41a38e0996e155d01b5ee3124d58ecc47' },
  ])('returns the id git gives to "$contents"', async ({ contents, id }) => {
    expect(await gitBlobIdOf(new TextEncoder().encode(contents))).toBe(id)
  })
})
