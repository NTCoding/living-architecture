import { describe, expect, it } from 'vitest'
import { InvalidPersonReply, PersonReply } from './person-reply'

describe('PersonReply', () => {
  it.each([
    [{ kind: 'approve' }, 'Approved.'],
    [{ kind: 'answer', answer: 'Bytes.' }, 'Bytes.'],
    [{ kind: 'continue' }, 'Carry on.'],
    [{ kind: 'skip' }, 'Go on without it.'],
  ])('reads %j as the message "%s"', (reply, message) => {
    expect(PersonReply.parse(reply).message()).toBe(message)
  })

  it('has the words and the conversation of an answer', () => {
    const reply = PersonReply.parse({ kind: 'answer', answer: ' Bytes. ', conversation: 2 })

    expect(reply.kind()).toBe('answer')
    expect(reply.words()).toBe('Bytes.')
    expect(reply.conversation()).toBe(2)
    expect(reply.toJSON()).toStrictEqual({ kind: 'answer', answer: 'Bytes.', conversation: 2 })
  })

  it('leaves the conversation open when the person named none', () => {
    expect(PersonReply.parse({ kind: 'answer', answer: 'Bytes.' }).conversation()).toBeNull()
  })

  it('has no words and no conversation when the person only decided', () => {
    const reply = PersonReply.parse({ kind: 'approve' })

    expect(reply.words()).toBeNull()
    expect(reply.conversation()).toBeNull()
  })

  it.each([{ kind: 'answer', answer: ' ' }, { kind: 'shout' }, null])(
    'refuses %j as a reply',
    (reply) => {
      expect(() => PersonReply.parse(reply)).toThrow(new InvalidPersonReply(reply))
    },
  )
})
