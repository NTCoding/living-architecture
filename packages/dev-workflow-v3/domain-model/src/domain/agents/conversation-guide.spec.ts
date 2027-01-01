import { describe, expect, it } from 'vitest'
import { ConversationGuide } from './conversation-guide'

describe('ConversationGuide', () => {
  it('tells an agent to explain what it found before it asks', () => {
    expect(ConversationGuide.singleton().raising()).toContain('explain what you found')
  })

  it('leaves the decision to the person while they talk', () => {
    expect(ConversationGuide.singleton().answering()).toContain('Never decide for them.')
  })
})
