import { EpicNotFoundError } from '@software-factory/planning-use-cases'
import { describe, expect, it } from 'vitest'
import { isEpicNotFoundError } from './epic-not-found'
import { FactoryHttpError } from './factory-http-error'

class TestNetworkError extends Error {
  constructor() {
    super('The network went away.')
    this.name = 'TestNetworkError'
  }
}

describe('isEpicNotFoundError', () => {
  it('returns true for a 404 of the factory', () => {
    expect(isEpicNotFoundError(new FactoryHttpError(404, 'not-found', 'No such epic.'))).toBe(true)
  })

  it('returns true for the EpicNotFoundError of the demo data', () => {
    expect(isEpicNotFoundError(new EpicNotFoundError('epic-that-left-the-board'))).toBe(true)
  })

  it('returns false for a 500 of the factory', () => {
    expect(isEpicNotFoundError(new FactoryHttpError(500, 'invalid-response', 'Bad body.'))).toBe(
      false,
    )
  })

  it('returns false for a network error', () => {
    expect(isEpicNotFoundError(new TestNetworkError())).toBe(false)
  })
})
