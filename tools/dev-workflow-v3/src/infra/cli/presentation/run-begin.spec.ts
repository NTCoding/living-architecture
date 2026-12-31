import { describe, expect, it } from 'vitest'
import { formatRunBegin } from './run-begin'

describe('formatRunBegin', () => {
  it.each([
    ['start' as const, 'The run issue-600-2 has started.'],
    ['resume' as const, 'The run issue-600-2 continues.'],
  ])('announces a run after %s', (begin, text) => {
    expect(formatRunBegin('issue-600-2', begin)).toStrictEqual({ text, exitCode: 0 })
  })
})
