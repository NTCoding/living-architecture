import { describe, expect, it } from 'vitest'
import { parseTypedReply } from './parse-typed-reply'

const PLAN = ['approve', 'answer'] as const
const STOPPED = ['continue', 'answer'] as const
const STOPPED_FOR_CHECKS = ['continue', 'skip', 'answer'] as const
const QUESTION = ['answer'] as const

describe('parseTypedReply', () => {
  it.each(['approve', 'Yes', ' y '])('approves with "%s"', (typed) => {
    expect(parseTypedReply(typed, PLAN)).toStrictEqual({ kind: 'approve' })
  })

  it.each(['continue', 'yes'])('continues a stopped run with "%s"', (typed) => {
    expect(parseTypedReply(typed, STOPPED)).toStrictEqual({ kind: 'continue' })
  })

  it('goes on without what the run stopped for', () => {
    expect(parseTypedReply('Skip', STOPPED_FOR_CHECKS)).toStrictEqual({ kind: 'skip' })
  })

  it.each([
    ['a question', QUESTION],
    ['a plan', PLAN],
    ['a stopped run', STOPPED],
  ])('takes words about %s as an answer', (_, replies) => {
    expect(parseTypedReply(' Use the new port. ', replies)).toStrictEqual({
      kind: 'answer',
      answer: 'Use the new port.',
      conversation: null,
    })
  })

  it.each(['no', 'skip'])('takes "%s" as an answer to a question', (typed) => {
    expect(parseTypedReply(typed, QUESTION)).toStrictEqual({
      kind: 'answer',
      answer: typed,
      conversation: null,
    })
  })

  it.each([null, '', '  ', 'exit', 'n', 'No'])('leaves the run paused with %j', (typed) => {
    expect(parseTypedReply(typed, PLAN)).toBeNull()
  })
})
