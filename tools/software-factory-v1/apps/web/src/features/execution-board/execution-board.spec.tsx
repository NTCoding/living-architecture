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

function mustFirst(elements: readonly HTMLElement[], description: string): HTMLElement {
  const first = elements.at(0)
  if (first === undefined) {
    throw new MissingElementError(description)
  }
  return first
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

describe('In Progress Execution Board and lazy telemetry drawers', () => {
  it('renders #409 anomaly and #411 suspended read-only notice with zero eager telemetry calls', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const spansSpy = vi.spyOn(client, 'getRunSpansAndTokens')
    const toolsSpy = vi.spyOn(client, 'getRunToolCalls')
    const transcriptsSpy = vi.spyOn(client, 'getRunTranscripts')

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)

    expect(await screen.findByTestId('timeline-run-409')).toBeInTheDocument()
    expect(screen.getByText(/Suspended workflow — Read-only telemetry view/i)).toBeInTheDocument()
    expect([
      spansSpy.mock.calls.length,
      toolsSpy.mock.calls.length,
      transcriptsSpy.mock.calls.length,
    ]).toStrictEqual([0, 0, 0])
  })

  it('fetches spans, tool calls, and transcripts lazily when drawer buttons are clicked', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const spansSpy = vi.spyOn(client, 'getRunSpansAndTokens')
    const toolsSpy = vi.spyOn(client, 'getRunToolCalls')
    const transcriptsSpy = vi.spyOn(client, 'getRunTranscripts')

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    await screen.findByTestId('timeline-run-409')

    await user.click(
      mustFirst(
        screen.getAllByRole('button', { name: 'Inspect Spans & Tokens' }),
        'the spans drawer button',
      ),
    )
    await waitFor(() => {
      expect(spansSpy).toHaveBeenCalledTimes(1)
    })

    await user.click(
      mustFirst(
        screen.getAllByRole('button', { name: 'Load Tool Calls' }),
        'the tool calls button',
      ),
    )
    await waitFor(() => {
      expect(toolsSpy).toHaveBeenCalledTimes(1)
    })

    await user.click(
      mustFirst(
        screen.getAllByRole('button', { name: 'Load Agent Transcripts' }),
        'the transcripts button',
      ),
    )
    await waitFor(() => {
      expect(transcriptsSpy).toHaveBeenCalledTimes(1)
    })
  })

  it('draws a time scale ruler and grows each bar in proportion to its duration', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    await screen.findByTestId('timeline-run-409')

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

  it('toggles between the TIMELINES ruler and the four BOARD columns', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    await screen.findByTestId('timeline-run-409')

    await user.click(screen.getByRole('button', { name: 'BOARD' }))

    expect(
      screen.getAllByRole('region').map((column) => column.getAttribute('aria-label')),
    ).toStrictEqual(expect.arrayContaining(['Queued', 'Implementing', 'AI Review', 'Human Review']))
  })

  it('narrows the runs to one epic when the epic filter changes', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    await screen.findByTestId('timeline-run-409')

    await user.selectOptions(
      screen.getByLabelText('Filter by epic'),
      'riviere-extraction-workflows-v1',
    )
    await user.click(screen.getByRole('button', { name: 'TIMELINES' }))

    expect(await screen.findByTestId('timeline-run-409')).toBeInTheDocument()
  })

  it('opens the timeline for the issue of a board card', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    await screen.findByTestId('timeline-run-409')

    await user.click(screen.getByRole('button', { name: 'BOARD' }))
    const column = await screen.findByRole('region', { name: 'AI Review' })
    await user.click(within(column).getByRole('button', { name: /#409/ }))

    expect(screen.getByRole('button', { name: 'TIMELINES' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('timeline-run-409')).toBeInTheDocument()
  })
})
