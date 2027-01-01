import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { FactoryClientProvider } from '../../runtime/factory-context'
import type { LocalFactoryClient } from '../../runtime/local-factory-client'
import { clientWithRun, conversationWith } from './__fixtures__/client-with-run'
import { RunDetailsPage } from './run-details-page'

class UnavailableRunsError extends Error {
  constructor() {
    super('The runs could not be read')
    this.name = 'UnavailableRunsError'
  }
}

function openRun(client: LocalFactoryClient, runId = 'issue-511'): void {
  render(
    <FactoryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/in-progress/${runId}`]}>
        <Routes>
          <Route path="/in-progress/:runId" element={<RunDetailsPage />} />
        </Routes>
      </MemoryRouter>
    </FactoryClientProvider>,
  )
}

describe('RunDetailsPage', () => {
  it('shows the ticket with a link to its epic and to its issue', async () => {
    openRun(
      clientWithRun({
        epicSlug: 'riviere-extraction-workflows-v1',
        issueUrl: 'https://github.com/issues/511',
      }),
    )

    expect(await screen.findByRole('link', { name: 'Extraction Workflows V1' })).toHaveAttribute(
      'href',
      '/epics/riviere-extraction-workflows-v1',
    )
    expect(screen.getByRole('link', { name: '#511 ↗' })).toHaveAttribute(
      'href',
      'https://github.com/issues/511',
    )
  })

  it('shows the address of an epic that is on no board', async () => {
    openRun(clientWithRun({ epicSlug: 'finished-long-ago' }))

    expect(await screen.findByRole('link', { name: 'finished-long-ago' })).toBeInTheDocument()
  })

  it.each([
    { count: 1, signal: 'Requires attention' },
    { count: 2, signal: 'Requires attention · 2' },
  ])('shows "$signal" next to the title', async ({ count, signal }) => {
    const conversations = Array.from({ length: count }, (_, index) =>
      conversationWith({ title: `Problem ${String(index)}`, number: index + 1 }),
    )
    openRun(clientWithRun({ status: 'suspended', conversations }))

    expect(await screen.findByText(signal)).toBeInTheDocument()
  })

  it('loads the technical details only after the person opened them', async () => {
    const user = userEvent.setup()
    const client = clientWithRun({})
    const transcripts = vi.spyOn(client, 'getRunTranscripts')
    openRun(client)
    const details = await screen.findByRole('button', { name: 'Technical details' })

    expect(transcripts).not.toHaveBeenCalled()

    await user.click(details)

    expect(await screen.findByText('No agent said anything yet.')).toBeInTheDocument()
    expect(transcripts).toHaveBeenCalledTimes(1)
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
      openRun(client)
      await screen.findByTestId('run-details-511')
      const runs = vi.spyOn(client, 'listExecutionRuns')

      await act(() => vi.advanceTimersByTimeAsync(10_500))

      expect(runs).toHaveBeenCalledTimes(reads)
    },
  )

  it('opens the newest run of an issue from the address of an earlier one', async () => {
    openRun(clientWithRun({ runId: 'issue-511-2' }))

    expect(await screen.findByTestId('run-details-511')).toBeInTheDocument()
  })

  it('says that there is no work on a ticket', async () => {
    openRun(clientWithRun({}), 'issue-999')

    expect(await screen.findByText('Ticket not found')).toBeInTheDocument()
  })

  it('reads the ticket again after a click on Retry', async () => {
    const user = userEvent.setup()
    const client = clientWithRun({})
    vi.spyOn(client, 'listExecutionRuns').mockRejectedValueOnce(new UnavailableRunsError())
    openRun(client)

    expect(await screen.findByText('The runs could not be read')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByTestId('run-details-511')).toBeInTheDocument()
  })
})
