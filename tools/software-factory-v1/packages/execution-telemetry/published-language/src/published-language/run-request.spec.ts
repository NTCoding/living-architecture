import { describe, expect, it } from 'vitest'
import { RUN_WORKS } from './run-request'

describe('RUN_WORKS', () => {
  it('has the work a person can start on a ticket or on a pull request', () => {
    expect(RUN_WORKS).toStrictEqual(['build-issue', 'review-pull-request', 'address-feedback'])
  })
})
