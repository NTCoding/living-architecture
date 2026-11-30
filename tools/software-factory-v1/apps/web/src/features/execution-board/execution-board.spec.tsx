import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

class MissingElementError extends Error {
  constructor(description: string) {
    super(`Expected ${description} to exist`)
    this.name = 'MissingElementError'
  }
}

function mustBar(bars: readonly HTMLElement[], labelPrefix: string): HTMLElement {
  const bar = bars.find(
    (candidate) => candidate.getAttribute('aria-label')?.startsWith(labelPrefix) === true,
  )
  if (bar === undefined) {
    throw new MissingElementError(`a gantt bar labelled '${labelPrefix}'`)
  }
  return bar
}

function createMemoryStorage(): KeyValueStorage {
  const entries = new Map<string, string>()
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value)
    },
    removeItem: (key) => {
      entries.delete(key)
    },
  }
}

describe('In Progress Board, collapsed List, and Run Details page', () => {
  it('defaults to the four-column BOARD view with zero eager telemetry calls', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const spansSpy = vi.spyOn(client, 'getRunSpansAndTokens')
    const toolsSpy = vi.spyOn(client, 'getRunToolCalls')
    const transcriptsSpy = vi.spyOn(client, 'getRunTranscripts')

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)

    expect(await screen.findByRole('region', { name: 'AI Review' })).toBeInTheDocument()
    expect(
      screen.getAllByRole('region').map((column) => column.getAttribute('aria-label')),
    ).toStrictEqual(expect.arrayContaining(['Queued', 'Implementing', 'AI Review', 'Human Review']))
    expect([
      spansSpy.mock.calls.length,
      toolsSpy.mock.calls.length,
      transcriptsSpy.mock.calls.length,
    ]).toStrictEqual([0, 0, 0])
  })

  it('switches to collapsed LIST view and navigates to Run Details on click', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    await screen.findByRole('region', { name: 'AI Review' })

    await user.click(screen.getByRole('button', { name: 'LIST' }))
    const row = await screen.findByTestId('list-run-409')
    expect(screen.queryByTestId('time-scale-409')).toBeNull()

    await user.click(row)
    expect(await screen.findByTestId('run-details-409')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Back to In Progress/i })).toBeInTheDocument()
  })

  it('opens Run Details from a Board card and lazy-loads telemetry tabs on click', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const spansSpy = vi.spyOn(client, 'getRunSpansAndTokens')
    const toolsSpy = vi.spyOn(client, 'getRunToolCalls')
    const transcriptsSpy = vi.spyOn(client, 'getRunTranscripts')

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    const column = await screen.findByRole('region', { name: 'AI Review' })
    await user.click(within(column).getByRole('button', { name: /#409/ }))

    expect(await screen.findByTestId('run-details-409')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Spans & Tokens' }))
    await waitFor(() => {
      expect(spansSpy).toHaveBeenCalledTimes(1)
    })

    await user.click(screen.getByRole('tab', { name: 'Tool Calls' }))
    await waitFor(() => {
      expect(toolsSpy).toHaveBeenCalledTimes(1)
    })

    await user.click(screen.getByRole('tab', { name: 'Agent Transcripts' }))
    await waitFor(() => {
      expect(transcriptsSpy).toHaveBeenCalledTimes(1)
    })
  })

  it('draws a time scale ruler and proportional Gantt bars on Run Details', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    const column = await screen.findByRole('region', { name: 'AI Review' })
    await user.click(within(column).getByRole('button', { name: /#409/ }))
    await screen.findByTestId('run-details-409')

    const ruler = screen.getByTestId('time-scale-409')
    const bars = within(
      screen.getByRole('list', { name: 'Step timeline for issue #409' }),
    ).getAllByRole('listitem')
    const setupBar = mustBar(bars, 'Setup')
    const reviewBar = mustBar(bars, 'AI Review')

    expect(
      within(ruler)
        .getAllByText(/^\d\d[m|s]$/)
        .map((tick) => tick.textContent),
    ).toStrictEqual(['00m', '10m', '20m', '30m', '40m', '44m'])
    expect(Number(reviewBar.style.flexGrow)).toBeGreaterThan(Number(setupBar.style.flexGrow))
    expect(reviewBar.getAttribute('data-tone')).toBe('crimson')
    expect(setupBar.getAttribute('data-tone')).toBe('teal')
  })

  it('renders suspended run notice on Run Details and supports ?issue= deep links and epic filter', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    const deepLinkView = render(
      <FactoryApp client={client} initialEntries={['/in-progress?issue=411']} />,
    )
    expect(await screen.findByText(/Run waiting for input/i)).toBeInTheDocument()
    deepLinkView.unmount()

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    await screen.findByRole('region', { name: 'AI Review' })
    await user.selectOptions(
      screen.getByLabelText('Filter by epic'),
      'riviere-extraction-workflows-v1',
    )
    expect(await screen.findByRole('button', { name: /#409/ })).toBeInTheDocument()
  })

  it('names a queued run after its ticket and says it has not started', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress/run-412']} />)

    expect(await screen.findByText('Reject invalid workflows')).toBeInTheDocument()
    expect(await screen.findByText('This run is queued')).toBeInTheDocument()
    expect(
      await screen.findByText('The workflow has not started this ticket yet, so there is nothing to time. The steps appear here once it runs.'),
    ).toBeInTheDocument()
    expect(await screen.findByText('EP-13 · Extraction Workflows V1')).toBeInTheDocument()
  })

  it('handles run not found, load errors, and Retry recovery on In Progress and Run Details', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const originalList = client.listExecutionRuns.bind(client)
    vi.spyOn(client, 'listExecutionRuns')
      .mockRejectedValueOnce(new MissingElementError('runs unavailable'))
      .mockRejectedValueOnce(new MissingElementError('runs unavailable'))
      .mockRejectedValueOnce(new MissingElementError('runs unavailable'))
      .mockImplementation(originalList)

    const boardView = render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    expect(await screen.findByText('In Progress failed to load')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('region', { name: 'AI Review' })).toBeInTheDocument()
    boardView.unmount()

    render(<FactoryApp client={client} initialEntries={['/in-progress/missing-run']} />)
    expect(await screen.findByText('Run not found')).toBeInTheDocument()
  })
})
