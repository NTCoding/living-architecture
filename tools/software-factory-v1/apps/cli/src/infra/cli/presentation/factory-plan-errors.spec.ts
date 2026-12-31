import { afterEach, describe, expect, it, vi } from 'vitest'
import { reportFactoryPlanFailure } from './factory-plan-errors'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('reportFactoryPlanFailure', () => {
  it('returns exit code 1 for a failure that is not an Error', () => {
    vi.spyOn(console, 'error').mockReturnValue(undefined)

    expect(reportFactoryPlanFailure('plain words')).toBe(1)
  })

  it('prints the words of a failure that is not an Error', () => {
    const print = vi.spyOn(console, 'error').mockReturnValue(undefined)

    reportFactoryPlanFailure('plain words')

    expect(print).toHaveBeenCalledWith('factory-plan: plain words')
  })
})
