import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'
import { clientWithRun } from './__fixtures__/client-with-run'

class MissingStepBarError extends Error {
  constructor(stepLabel: string) {
    super(`Expected a gantt bar labelled '${stepLabel}' to exist`)
    this.name = 'MissingStepBarError'
  }
}

function stepBar(stepLabel: string): HTMLElement {
  const bar = within(screen.getByRole('list', { name: 'Step timeline for issue #409' }))
    .getAllByRole('listitem')
    .find((candidate) => candidate.getAttribute('aria-label')?.startsWith(stepLabel) === true)
  if (bar === undefined) {
    throw new MissingStepBarError(stepLabel)
  }
  return bar
}

async function openRun409FromTheBoard(user: UserEvent, client: LocalFactoryClient): Promise<void> {
  render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
  const column = await screen.findByRole('region', { name: 'AI Review' })
  await user.click(within(column).getByRole('button', { name: /#409/ }))
  await screen.findByTestId('run-details-409')
}

describe('RunDetailsPage', () => {
  it('opens when the reader presses the card of a run on the board', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    await openRun409FromTheBoard(user, client)

    expect(screen.getByTestId('run-details-409')).toBeInTheDocument()
  })

  it.each([
    { status: 'running', times: 'again', reads: 1 },
    { status: 'completed', times: 'no more', reads: 0 },
  ] as const)(
    'reads a $status run $times when 10 seconds have passed',
    async ({ status, reads }) => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      onTestFinished(() => {
        vi.useRealTimers()
      })
      const client = clientWithRun({ status })
      render(<FactoryApp client={client} initialEntries={['/in-progress/issue-511']} />)
      await screen.findByRole('tab', { name: 'Tool Calls' })
      const runsSpy = vi.spyOn(client, 'listExecutionRuns')

      await act(() => vi.advanceTimersByTimeAsync(10_500))

      expect(runsSpy).toHaveBeenCalledTimes(reads)
    },
  )

  it('reads the spans once when the reader opens the Spans & Tokens tab', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const spansSpy = vi.spyOn(client, 'getRunSpansAndTokens')
    await openRun409FromTheBoard(user, client)

    await user.click(screen.getByRole('tab', { name: 'Spans & Tokens' }))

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
    await user.click(await screen.findByRole('tab', { name: 'Spans & Tokens' }))

    await act(() => vi.advanceTimersByTimeAsync(10_500))

    expect(spansSpy).toHaveBeenCalledTimes(2)
  })

  it('reads the tool calls once when the reader opens the Tool Calls tab', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const toolsSpy = vi.spyOn(client, 'getRunToolCalls')
    await openRun409FromTheBoard(user, client)

    await user.click(screen.getByRole('tab', { name: 'Tool Calls' }))

    await waitFor(() => {
      expect(toolsSpy).toHaveBeenCalledTimes(1)
    })
  })

  it('reads the transcripts once when the reader opens the Agent Transcripts tab', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const transcriptsSpy = vi.spyOn(client, 'getRunTranscripts')
    await openRun409FromTheBoard(user, client)

    await user.click(screen.getByRole('tab', { name: 'Agent Transcripts' }))

    await waitFor(() => {
      expect(transcriptsSpy).toHaveBeenCalledTimes(1)
    })
  })

  it('ticks the time scale of a 44 minute run every ten minutes', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    await openRun409FromTheBoard(user, client)

    const ruler = screen.getByTestId('time-scale-409')

    expect(
      within(ruler)
        .getAllByText(/^\d\d[m|s]$/)
        .map((tick) => tick.textContent),
    ).toStrictEqual(['00m', '10m', '20m', '30m', '40m', '44m'])
  })

  it('draws the bar of a longer step wider than the bar of a shorter one', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    await openRun409FromTheBoard(user, client)

    const setupBar = stepBar('Setup')
    const reviewBar = stepBar('AI Review')
    expect(Number(reviewBar.style.flexGrow)).toBeGreaterThan(Number(setupBar.style.flexGrow))
  })

  it('draws the bar of an anomalous step in crimson', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    await openRun409FromTheBoard(user, client)

    expect(stepBar('AI Review').getAttribute('data-tone')).toBe('crimson')
  })

  it('draws the bar of a completed step in teal', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    await openRun409FromTheBoard(user, client)

    expect(stepBar('Setup').getAttribute('data-tone')).toBe('teal')
  })

  it('opens the question of a suspended run from the address of its issue', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress?issue=411']} />)

    expect(
      await screen.findByRole('heading', { name: 'The factory has a question' }),
    ).toBeInTheDocument()
  })

  it('opens the newest run of an issue from the address of an earlier run', async () => {
    const client = clientWithRun({ runId: 'issue-511-2' })

    render(<FactoryApp client={client} initialEntries={['/in-progress/issue-511']} />)

    expect(await screen.findByTestId('run-details-511')).toBeInTheDocument()
  })

  it.each([
    ['waiting', 'GITHUB CHECKS …'],
    ['passed', 'GITHUB CHECKS ✓'],
    ['failed', 'GITHUB CHECKS !'],
    ['left-out', '(not all passed)'],
  ] as const)('shows that the checks on GitHub are %s', async (status, text) => {
    const client = clientWithRun({ githubChecks: { status, failed: [] } })

    render(<FactoryApp client={client} initialEntries={['/in-progress/issue-511']} />)

    const checks = await screen.findByRole('region', { name: 'Checks on GitHub' })
    expect(within(checks).getByText(text)).toBeInTheDocument()
  })

  it('links to the page of a check that failed', async () => {
    const url = 'https://github.test/checks/main'
    const client = clientWithRun({
      githubChecks: { status: 'failed', failed: [{ name: 'main', url }] },
    })

    render(<FactoryApp client={client} initialEntries={['/in-progress/issue-511']} />)

    expect(await screen.findByRole('link', { name: 'main ↗' })).toHaveAttribute('href', url)
  })

  it('leaves the checks on GitHub out until the run looked at them', async () => {
    render(<FactoryApp client={clientWithRun({})} initialEntries={['/in-progress/issue-511']} />)

    await screen.findByTestId('run-details-511')
    expect(screen.queryByRole('region', { name: 'Checks on GitHub' })).toBeNull()
  })

  it('leaves the reviewers line out while no reviewer has looked at the run', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress/run-412']} />)

    expect(await screen.findByText('This run is queued')).toBeInTheDocument()
    expect(screen.queryByText('Reviewers:')).toBeNull()
  })

  it('names a queued run after its ticket', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress/run-412']} />)

    expect(await screen.findByText('Reject invalid workflows')).toBeInTheDocument()
  })

  it('names the epic of a queued run', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress/run-412']} />)

    expect(await screen.findByText('EP-13 · Extraction Workflows V1')).toBeInTheDocument()
  })

  it('says a queued run has nothing to time yet', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress/run-412']} />)

    expect(await screen.findByText('This run is queued')).toBeInTheDocument()
    expect(
      screen.getByText(
        'The workflow has not started this ticket yet, so there is nothing to time. The steps appear here once it runs.',
      ),
    ).toBeInTheDocument()
  })

  it('says the run is not found when the address names an unknown run', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress/missing-run']} />)

    expect(await screen.findByText('Run not found')).toBeInTheDocument()
  })
})
