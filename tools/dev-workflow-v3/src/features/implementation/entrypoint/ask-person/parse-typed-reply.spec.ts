import { describe, expect, it } from 'vitest'
import { parseTypedReply } from './parse-typed-reply'

const PLAN = ['approve', 'change'] as const
const OPEN_PLAN = ['answer', 'change'] as const
const STOPPED = ['continue', 'answer'] as const
const QUESTION = ['answer'] as const
const UNDECIDED = ['change'] as const

describe('parseTypedReply', () => {
  it.each(['approve', 'Yes', ' y '])('approves with "%s"', (typed) => {
    expect(parseTypedReply(typed, PLAN)).toStrictEqual({ kind: 'approve' })
  })

  it.each(['continue', 'yes'])('continues a stopped agent with "%s"', (typed) => {
    expect(parseTypedReply(typed, STOPPED)).toStrictEqual({ kind: 'continue' })
  })

  it('takes other words about a plan as a change', () => {
    expect(parseTypedReply(' Split the second item. ', PLAN)).toStrictEqual({
      kind: 'change',
      changes: 'Split the second item.',
    })
  })

  it('takes words about responses that need a decision as a change', () => {
    expect(parseTypedReply('Fix comment 12.', UNDECIDED)).toStrictEqual({
      kind: 'change',
      changes: 'Fix comment 12.',
    })
  })

  it.each([
    ['a question', QUESTION],
    ['a plan with an open question', OPEN_PLAN],
    ['a stopped agent', STOPPED],
  ])('takes words about %s as an answer', (_, replies) => {
    expect(parseTypedReply('Use the new port.', replies)).toStrictEqual({
      kind: 'answer',
      answer: 'Use the new port.',
    })
  })

  it('takes "no" as an answer to a question', () => {
    expect(parseTypedReply('no', QUESTION)).toStrictEqual({ kind: 'answer', answer: 'no' })
  })

  it.each([null, '', '  ', 'exit', 'n', 'No'])('leaves the run waiting with %j', (typed) => {
    expect(parseTypedReply(typed, PLAN)).toBeNull()
  })
})
