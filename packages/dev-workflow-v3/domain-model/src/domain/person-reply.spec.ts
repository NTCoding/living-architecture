import { describe, expect, it } from 'vitest'
import { InvalidPersonReply, PersonReply } from './person-reply'

describe('PersonReply', () => {
  it('keeps the words of an answer', () => {
    const reply = PersonReply.parse({ kind: 'answer', answer: 'Use the existing port.' })

    expect(reply.words()).toBe('Use the existing port.')
  })

  it('keeps the words of a change', () => {
    const reply = PersonReply.parse({ kind: 'change', changes: 'Split the second item.' })

    expect(reply.words()).toBe('Split the second item.')
  })

  it('has no words when the person approves', () => {
    expect(PersonReply.parse({ kind: 'approve' }).words()).toBeNull()
  })

  it('has no words when the person only continues the run', () => {
    expect(PersonReply.parse({ kind: 'continue' }).words()).toBeNull()
  })

  it.each([
    ['an approval', { kind: 'approve' }, 'approve'],
    ['a change', { kind: 'change', changes: 'Drop it.' }, 'change'],
    ['an answer', { kind: 'answer', answer: 'Yes.' }, 'answer'],
    ['a continuation', { kind: 'continue' }, 'continue'],
  ])('tells %s apart by its kind', (_label, value, kind) => {
    expect(PersonReply.parse(value).kind()).toBe(kind)
  })

  it('trims the words of the person', () => {
    expect(PersonReply.parse({ kind: 'answer', answer: '  Yes.  ' }).words()).toBe('Yes.')
  })

  it.each([
    ['an answer of only spaces', { kind: 'answer', answer: '   ' }],
    ['an empty change', { kind: 'change', changes: '' }],
    ['a reply of an unknown kind', { kind: 'maybe' }],
    ['no reply at all', undefined],
  ])('rejects %s', (_label, value) => {
    expect(() => PersonReply.parse(value)).toThrow(InvalidPersonReply)
  })

  it('writes itself down in the shape it was parsed from', () => {
    const written = { kind: 'change', changes: 'Split the second item.' }

    expect(PersonReply.parse(written).toJSON()).toStrictEqual(written)
  })
})
