import { describe, expect, it } from 'vitest'
import { ExecutionRunNotFoundError } from './execution-run-not-found-error'

describe('ExecutionRunNotFoundError', () => {
  it('includes the missing run id in its message', () => {
    expect(new ExecutionRunNotFoundError('run-999').message).toBe(
      "Execution run 'run-999' was not found.",
    )
  })
})
