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

  it('shows the type of a v2 message part that has no text', () => {
    const content = JSON.stringify({
      format: 2,
      parts: [{ type: 'reasoning', reasoning: 'Thinking' }],
    })

    expect(parseMastraMessageText({ ...MESSAGE, content })).toBe('[reasoning]')
  })

  it.each(['not json', '{"format":2,"parts":"not-an-array"}'])(
    'returns the raw content of a v2 message without readable parts: %s',
    (content) => {
      expect(parseMastraMessageText({ ...MESSAGE, content })).toBe(content)
    },
  )
})
