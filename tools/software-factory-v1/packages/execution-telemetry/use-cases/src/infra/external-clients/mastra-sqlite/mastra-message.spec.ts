import { describe, expect, it } from 'vitest'
import { parseMastraMessageText, type MastraMessageRecord } from './mastra-message'

const MESSAGE: MastraMessageRecord = {
  messageId: 'm1',
  threadId: 'issue-501-planner',
  role: 'assistant',
  contentType: 'v2',
  content: '',
  createdAt: '2026-10-26T19:01:00.000Z',
}

describe('parseMastraMessageText', () => {
  it('returns the content of a message that is not a v2 message', () => {
    expect(
      parseMastraMessageText({ ...MESSAGE, contentType: 'text', content: 'Plain text answer' }),
    ).toBe('Plain text answer')
  })

  it('joins the text parts of a v2 message with a blank line', () => {
    const content = JSON.stringify({
      format: 2,
      parts: [
        { type: 'text', text: 'first' },
        { type: 'text', text: 'second' },
      ],
    })

    expect(parseMastraMessageText({ ...MESSAGE, content })).toBe('first\n\nsecond')
  })

  it('reads what the model thought and why it failed', () => {
    const content = JSON.stringify({
      format: 2,
      parts: [
        { type: 'reasoning', reasoning: 'The list needs a header.' },
        { type: 'error', error: { name: 'AI_APICallError', message: 'The key expired.' } },
      ],
    })

    expect(parseMastraMessageText({ ...MESSAGE, content })).toBe(
      'The list needs a header.\n\nThe key expired.',
    )
  })

  it('leaves out the parts of a v2 message that have no words', () => {
    const content = JSON.stringify({
      format: 2,
      parts: [
        { type: 'step-start' },
        { type: 'reasoning', reasoning: '' },
        { type: 'tool-invocation', toolInvocation: { toolName: 'read_file' } },
      ],
    })

    expect(parseMastraMessageText({ ...MESSAGE, content })).toBe('')
  })

  it.each(['not json', '{"format":2,"parts":"not-an-array"}'])(
    'returns the raw content of a v2 message without readable parts: %s',
    (content) => {
      expect(parseMastraMessageText({ ...MESSAGE, content })).toBe(content)
    },
  )
})
