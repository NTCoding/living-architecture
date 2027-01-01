import type { TranscriptMessage } from '@software-factory/execution-telemetry-published-language'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { RunConversation } from './run-conversation'

const TASK: TranscriptMessage = {
  agentId: 'code-review',
  role: 'user',
  content: 'Review the change.\n\nRead every file first.',
  createdAt: '2026-11-29T09:00:00.000Z',
}

describe('RunConversation', () => {
  it('shows who got a task and who answered', () => {
    render(<RunConversation messages={[TASK, { ...TASK, role: 'assistant', content: 'Done.' }]} />)

    expect(screen.getAllByRole('button').map((button) => button.textContent)).toStrictEqual([
      expect.stringContaining('Code reviewgets a taskReview the change.'),
      expect.stringContaining('Code reviewanswersDone.'),
    ])
  })

  it('shows the whole message after a click, and hides it after another one', async () => {
    const user = userEvent.setup()
    render(<RunConversation messages={[TASK]} />)

    await user.click(screen.getByRole('button'))
    expect(screen.getByText('Read every file first.')).toBeVisible()

    await user.click(screen.getByRole('button'))
    expect(screen.queryByText('Read every file first.')).not.toBeInTheDocument()
  })

  it('shows an answer that is data with a label for each part', async () => {
    const user = userEvent.setup()
    const content = JSON.stringify({
      verdict: 'The change is good.',
      risks: [],
      findings: [{ file: 'a.ts' }],
    })
    render(<RunConversation messages={[{ ...TASK, role: 'assistant', content }]} />)

    await user.click(screen.getByRole('button'))

    expect(screen.getAllByRole('term').map((term) => term.textContent)).toStrictEqual([
      'Verdict',
      'Risks',
      'Findings',
      'File',
    ])
    expect(screen.getByText('None')).toBeVisible()
    expect(screen.getByText('a.ts')).toBeVisible()
  })
})
