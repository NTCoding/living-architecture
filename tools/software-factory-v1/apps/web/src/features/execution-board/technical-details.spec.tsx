import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FactoryClientProvider } from '../../runtime/factory-context'
import type { LocalFactoryClient } from '../../runtime/local-factory-client'
import { clientWithRun, runWith } from './__fixtures__/client-with-run'
import { TechnicalDetails } from './technical-details'

const RUN = runWith({})

class UnreadableDatabaseError extends Error {
  constructor() {
    super('The database is locked.')
    this.name = 'UnreadableDatabaseError'
  }
}

function renderDetails(prepare: (client: LocalFactoryClient) => void = () => undefined): void {
  const client = clientWithRun({})
  prepare(client)
  render(
    <FactoryClientProvider client={client}>
      <TechnicalDetails run={RUN} />
    </FactoryClientProvider>,
  )
}

function textsOf(list: string): readonly string[] {
  return within(screen.getByRole('list', { name: list }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)
}

describe('TechnicalDetails', () => {
  it('shows the model of the run', async () => {
    renderDetails()

    expect(screen.getByText('Model: demo/model')).toBeInTheDocument()
    expect(await screen.findByText('No agent said anything yet.')).toBeInTheDocument()
  })

  it('shows what the agents said, the newest first', async () => {
    const message = { agentId: 'planner', role: 'assistant' as const }
    renderDetails((client) => {
      vi.spyOn(client, 'getRunTranscripts').mockResolvedValue({
        runId: 'issue-511',
        messages: [
          { ...message, content: 'I read the ticket.', createdAt: '2026-11-29T09:01:00.000Z' },
          { ...message, content: 'I wrote the plan.', createdAt: '2026-11-29T09:02:00.000Z' },
        ],
      })
    })

    await screen.findByText('I wrote the plan.')

    expect(textsOf('What the agents said')).toStrictEqual([
      expect.stringContaining('plannerI wrote the plan.'),
      expect.stringContaining('plannerI read the ticket.'),
    ])
  })

  it('shows the tools that the agents used and how long each one took', async () => {
    const user = userEvent.setup()
    const startedAt = '2026-11-29T09:01:00.000Z'
    renderDetails((client) => {
      vi.spyOn(client, 'getRunToolCalls').mockResolvedValue({
        runId: 'issue-511',
        calls: [
          { index: 1, toolName: 'read_file', durationMs: 12, startedAt, subject: 'src/hash.ts' },
          { index: 2, toolName: 'execute_command', durationMs: 18_400, startedAt },
          { index: 3, toolName: 'grep', startedAt },
        ],
        totalCalls: 3,
      })
    })

    await user.click(screen.getByRole('tab', { name: 'Tool Calls' }))
    await screen.findByText('read_file')

    expect(textsOf('Tools that the agents used')).toStrictEqual([
      expect.stringContaining('runninggrep'),
      expect.stringContaining('18.4sexecute_command'),
      expect.stringContaining('12msread_filesrc/hash.ts'),
    ])
  })

  it('shows the time and the tokens of the agents with their total', async () => {
    const user = userEvent.setup()
    renderDetails((client) => {
      vi.spyOn(client, 'getRunSpansAndTokens').mockResolvedValue({
        runId: 'issue-511',
        spans: [
          {
            spanId: 'a',
            name: 'planner.draft-plan',
            durationSeconds: 95,
            tokensUsed: 1200,
            detail: '',
          },
        ],
        totalTokens: 1200,
      })
    })

    await user.click(screen.getByRole('tab', { name: 'Spans & Tokens' }))
    await screen.findByText('planner.draft-plan')

    expect(textsOf('Time and tokens of the agents')).toStrictEqual([
      'planner.draft-plan1m 35s1,200 tokens',
      'Total1,200 tokens',
    ])
  })

  it.each([
    { tab: 'Tool Calls', caption: 'No agent used a tool yet.' },
    { tab: 'Spans & Tokens', caption: 'No agent finished any work yet.' },
  ])('says "$caption" on the tab $tab of a new run', async ({ tab, caption }) => {
    const user = userEvent.setup()
    renderDetails()

    await user.click(screen.getByRole('tab', { name: tab }))

    expect(await screen.findByText(caption)).toBeInTheDocument()
  })

  it('shows why the details did not load', async () => {
    renderDetails((client) => {
      vi.spyOn(client, 'getRunTranscripts').mockRejectedValue(new UnreadableDatabaseError())
    })

    expect(await screen.findByText('The database is locked.')).toBeInTheDocument()
  })
})
