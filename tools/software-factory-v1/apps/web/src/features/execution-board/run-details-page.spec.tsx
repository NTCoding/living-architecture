import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'
import { clientWithRun } from './__fixtures__/client-with-run'

class TelemetryError extends Error {
  constructor() {
    super('The telemetry is locked.')
    this.name = 'TelemetryError'
  }
}

async function openTicket409(user: UserEvent, client: LocalFactoryClient): Promise<void> {
  render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
  const column = await screen.findByRole('region', { name: 'AI review' })
  await user.click(within(column).getByRole('button', { name: /#409/ }))
  await screen.findByRole('list', { name: 'Steps of the ticket' })
}

describe('RunDetailsPage', () => {
  it('shows the facts about the ticket with a label for each', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    await openTicket409(user, client)

    expect(screen.getAllByRole('term').map((term) => term.textContent)).toStrictEqual(
      expect.arrayContaining(['Ticket', 'Pull request', 'Epic', 'Time']),
    )
  })

  it.each([
    { status: 'running', times: 'again', reads: 1 },
    { status: 'completed', times: 'no more', reads: 0 },
  ] as const)(
    'reads a $status ticket $times when 10 seconds have passed',
    async ({ status, reads }) => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      onTestFinished(() => {
        vi.useRealTimers()
      })
      const client = clientWithRun({ status })
      render(<FactoryApp client={client} initialEntries={['/in-progress/issue-511']} />)
      await screen.findByRole('button', { name: 'Tools' })
      const runsSpy = vi.spyOn(client, 'listExecutionRuns')

      await act(() => vi.advanceTimersByTimeAsync(10_500))

      expect(runsSpy).toHaveBeenCalledTimes(reads)
    },
  )

  it('reads the work of the agents once when the page opens', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const spansSpy = vi.spyOn(client, 'getRunSpansAndTokens')

    await openTicket409(user, client)

    await waitFor(() => {
      expect(spansSpy).toHaveBeenCalledTimes(1)
    })
  })

  it('reads the open tab of a running run again when 10 seconds have passed', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    onTestFinished(() => {
      vi.useRealTimers()
    })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const client = clientWithRun({ status: 'running' })
    const spansSpy = vi.spyOn(client, 'getRunSpansAndTokens')
    render(<FactoryApp client={client} initialEntries={['/in-progress/issue-511']} />)
    await user.click(await screen.findByRole('button', { name: 'Agents' }))

    await act(() => vi.advanceTimersByTimeAsync(10_500))

    expect(spansSpy).toHaveBeenCalledTimes(2)
  })

  it('reads the tool calls once when the person opens the tools', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const toolsSpy = vi.spyOn(client, 'getRunToolCalls')
    await openTicket409(user, client)

    await user.click(screen.getByRole('button', { name: 'Tools' }))

    await waitFor(() => {
      expect(toolsSpy).toHaveBeenCalledTimes(1)
    })
  })

  it('reads the transcripts once when the person opens the conversation', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const transcriptsSpy = vi.spyOn(client, 'getRunTranscripts')
    await openTicket409(user, client)

    await user.click(screen.getByRole('button', { name: 'Conversation' }))

    await waitFor(() => {
      expect(transcriptsSpy).toHaveBeenCalledTimes(1)
    })
  })

  it('shows how long each step took', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    await openTicket409(user, client)

    const steps = within(screen.getByRole('list', { name: 'Steps of the ticket' }))
    expect(steps.getAllByRole('listitem').at(0)).toHaveTextContent(/^Setup\d/)
  })

  it('shows what each reviewer said', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    await openTicket409(user, client)

    const reviews = within(screen.getByRole('list', { name: 'Reviews of the pull request' }))
    expect(reviews.getAllByRole('listitem').at(0)).toHaveTextContent(/^Architecture/)
  })

  it('opens the question of a suspended run from the address of its issue', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress?issue=411']} />)

    expect(
      await screen.findByRole('heading', { name: 'The agents have a question for you' }),
    ).toBeInTheDocument()
  })

  it('opens the newest run of an issue from the address of an earlier run', async () => {
    const client = clientWithRun({ runId: 'issue-511-2' })

    render(<FactoryApp client={client} initialEntries={['/in-progress/issue-511']} />)

    expect(
      await screen.findByRole('heading', { name: 'Store the file hashes' }),
    ).toBeInTheDocument()
  })

  it('shows the title, the epic and no steps of a ticket that is queued', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress/run-412']} />)

    expect(await screen.findByRole('heading', { name: 'Reject invalid workflows' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Extraction Workflows V1' })).toBeVisible()
    expect(screen.getByText('The agents have not started yet')).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Reviews' })).not.toBeInTheDocument()
  })

  it('uses the number of a ticket without a title', async () => {
    const client = clientWithRun({ title: undefined, settings: undefined, status: 'running' })

    render(<FactoryApp client={client} initialEntries={['/in-progress/issue-511']} />)

    expect(await screen.findByRole('heading', { name: 'Ticket #511' })).toBeVisible()
    expect(screen.getByText('No steps recorded')).toBeVisible()
  })

  it('says that it has no record of a ticket that it does not know', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress/missing-run']} />)

    expect(await screen.findByRole('heading', { name: 'Ticket not found' })).toBeVisible()
    expect(screen.getByText('The factory has no record of this ticket')).toBeVisible()
  })

  it.each([
    { failure: new TelemetryError(), reason: 'The telemetry is locked.' },
    { failure: 'no reason', reason: 'The factory gave no reason.' },
  ])('shows “$reason” when the work of the agents does not load', async ({ failure, reason }) => {
    const client = clientWithRun({ status: 'completed' })
    vi.spyOn(client, 'getRunSpansAndTokens').mockRejectedValue(failure)

    render(<FactoryApp client={client} initialEntries={['/in-progress/issue-511']} />)

    expect(await screen.findByRole('alert')).toHaveTextContent(`This did not load${reason}`)
  })
})
