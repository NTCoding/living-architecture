import { describe, expect, it } from 'vitest'
import { parseReplyOptions } from './parse-reply-options'

describe('parseReplyOptions', () => {
  it.each([
    [{ approve: true }, { kind: 'approve' }],
    [{ skip: true }, { kind: 'skip' }],
    [{ answer: 'Bytes.' }, { kind: 'answer', answer: 'Bytes.', conversation: null }],
    [
      { answer: 'Bytes.', conversation: '2' },
      { kind: 'answer', answer: 'Bytes.', conversation: 2 },
    ],
  ])('reads %j', (options, reply) => {
    expect(parseReplyOptions(options)).toStrictEqual(reply)
  })

  it('reads no reply without an option', () => {
    expect(parseReplyOptions({})).toBeNull()
  })

  it('rejects two replies at once', () => {
    expect(() => parseReplyOptions({ approve: true, answer: 'Split it.' })).toThrow(
      'Give one reply: --approve, --answer or --skip.',
    )
  })

  it('rejects an empty answer', () => {
    expect(() => parseReplyOptions({ answer: ' ' })).toThrow(
      "The text after --answer can't be empty.",
    )
  })

  it.each([
    { answer: 'Bytes.', conversation: 'first' },
    { answer: 'Bytes.', conversation: '0' },
    { conversation: '2' },
  ])('rejects the conversation in %j', (options) => {
    expect(() => parseReplyOptions(options)).toThrow(
      '--conversation needs the number of a conversation and an --answer.',
    )
  })
})
