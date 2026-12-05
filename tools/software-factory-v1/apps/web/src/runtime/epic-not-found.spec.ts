import { EpicNotFoundError } from '@software-factory/planning-use-cases'
import { describe, expect, it } from 'vitest'
import { isEpicNotFoundError } from './epic-not-found'
import { FactoryHttpError } from './http-factory-parsers'

class TestNetworkError extends Error {
  constructor() {
    super('The network went away.')
    this.name = 'TestNetworkError'
  }
}

describe('isEpicNotFoundError', () => {
  it('reads the 404 the factory answers with for an epic it does not hold', () => {
    expect(isEpicNotFoundError(new FactoryHttpError(404, 'not-found', 'No such epic.'))).toBe(true)
  })

  it('reads the error the demo data names for an epic it does not hold', () => {
    expect(isEpicNotFoundError(new EpicNotFoundError('epic-that-left-the-board'))).toBe(true)
  })

  it('reads a failed request that is not a missing epic as a failure', () => {
    expect(isEpicNotFoundError(new FactoryHttpError(500, 'invalid-response', 'Bad body.'))).toBe(
      false,
    )
  })

  it('reads an error that names no missing epic as a failure', () => {
    expect(isEpicNotFoundError(new TestNetworkError())).toBe(false)
  })
})
