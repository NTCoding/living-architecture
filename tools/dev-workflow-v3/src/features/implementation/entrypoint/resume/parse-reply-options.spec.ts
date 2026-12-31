import { describe, expect, it } from 'vitest'
import { parseReplyOptions } from './parse-reply-options'

describe('parseReplyOptions', () => {
  it.each([
    [{ approve: true }, { kind: 'approve' }],
    [{ changes: 'Split it.' }, { kind: 'change', changes: 'Split it.' }],
    [{ answer: 'Bytes.' }, { kind: 'answer', answer: 'Bytes.' }],
  ])('reads %j', (options, reply) => {
    expect(parseReplyOptions(options)).toStrictEqual(reply)
  })

  it('reads no reply without an option', () => {
    expect(parseReplyOptions({})).toBeNull()
  })

  it('rejects two replies at once', () => {
    expect(() => parseReplyOptions({ approve: true, changes: 'Split it.' })).toThrow(
      'Give one reply: --approve, --changes or --answer.',
    )
  })

  it.each([{ changes: ' ' }, { answer: '' }])('rejects the empty text in %j', (options) => {
    expect(() => parseReplyOptions(options)).toThrow(
      "The text after --changes or --answer can't be empty.",
    )
  })
})
