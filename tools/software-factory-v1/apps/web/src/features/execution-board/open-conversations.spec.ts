import { describe, expect, it } from 'vitest'
import { conversationWith, runWith } from './__fixtures__/client-with-run'
import { attentionOf } from './open-conversations'

const TWO_OPEN = [
  conversationWith({ title: 'First', number: 1 }),
  conversationWith({ title: 'Second', number: 2 }),
  conversationWith({ title: 'Third', number: undefined, resolved: true }),
]

describe('attentionOf', () => {
  it('is the number of open conversations of a stopped run', () => {
    expect(attentionOf(runWith({ status: 'suspended', conversations: TWO_OPEN }))).toBe(2)
  })

  it('is 1 for a failed run without a conversation', () => {
    expect(attentionOf(runWith({ status: 'failed' }))).toBe(1)
  })

  it.each([
    { situation: 'a run that works', run: { status: 'running' as const } },
    { situation: 'a closed issue', run: { status: 'failed' as const, issueClosed: true } },
  ])('is undefined for $situation', ({ run }) => {
    expect(attentionOf(runWith({ ...run, conversations: TWO_OPEN }))).toBeUndefined()
  })
})
