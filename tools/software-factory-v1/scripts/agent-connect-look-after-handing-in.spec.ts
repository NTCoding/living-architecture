import { DocumentRevisionConflictError } from '@software-factory/planning-domain-model'
import { EpicRevisionConflictError } from '@software-factory/planning-use-cases'
import { describe, expect, it } from 'vitest'
import { lookAfterHandingIn } from './agent-connect'

class UnplannedFailure extends Error {
  constructor() {
    super('The planning directory could not be read.')
    this.name = 'UnplannedFailure'
  }
}

describe('lookAfterHandingIn', () => {
  it.each([
    new EpicRevisionConflictError('rev-read', 'rev-now'),
    new DocumentRevisionConflictError('rev-read', 'rev-now'),
  ])('looks again when the save of the answer throws $name', async (conflict) => {
    const look = await lookAfterHandingIn({
      handIn: async () => {
        throw conflict
      },
      nextLook: async () => ({ kind: 'ends the run', pass: { lines: [], exitCode: 0 } }),
    })

    expect(look).toStrictEqual({ kind: 'looks again' })
  })

  it('rethrows any other error of the save', async () => {
    await expect(
      lookAfterHandingIn({
        handIn: async () => {
          throw new UnplannedFailure()
        },
        nextLook: async () => ({ kind: 'looks again' }),
      }),
    ).rejects.toThrow(UnplannedFailure)
  })
})
