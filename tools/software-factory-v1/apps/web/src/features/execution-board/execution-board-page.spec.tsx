import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { FactoryClientProvider } from '../../runtime/factory-context'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { ExecutionBoardPage } from './execution-board-page'

class UnavailableRunsError extends Error {
  constructor() {
    super('The runs could not be read')
    this.name = 'UnavailableRunsError'
  }
}

const RUN: ExecutionRunSummary = {
  runId: 'issue-409',
  issueNumber: 409,
  epicSlug: 'riviere-extraction-workflows-v1',
  title: 'Support nested attributes',
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 872,
  conversations: [],
  reviewFindings: [],
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

const RUN_IN_REVIEW: ExecutionRunSummary = {
  ...RUN,
  runId: 'issue-410',
  issueNumber: 410,
  title: 'Save and restore config hashes',
  status: 'completed',
  boardColumn: 'human-review',
  prNumber: 429,
}

const SUSPENDED_RUN: ExecutionRunSummary = {
  ...RUN,
  runId: 'issue-411',
  issueNumber: 411,
  title: 'Persist serialized state',
  status: 'suspended',
}

function clientWith(...runs: readonly ExecutionRunSummary[]): LocalFactoryClient {
  return new LocalFactoryClient({
    storage: createMemoryStorage(),
    telemetrySeed: { runs, spansByRun: {}, toolCallsByRun: {}, transcriptsByRun: {} },
  })
}

function OpenedPage() {
  const { pathname } = useLocation()
  return <output aria-label="Opened page">{pathname}</output>
}

function openBoard(client = clientWith(RUN), address = '/in-progress'): void {
  render(
    <FactoryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <Routes>
          <Route path="/in-progress" element={<ExecutionBoardPage />} />
          <Route path="*" element={<OpenedPage />} />
        </Routes>
      </MemoryRouter>
    </FactoryClientProvider>,
  )
}

async function cardsIn(column: string): Promise<readonly HTMLElement[]> {
  const region = await screen.findByRole('region', { name: column })
  return within(region).getAllByRole('button')
}

async function openList(): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name: 'LIST' }))
}

describe('ExecutionBoardPage', () => {
  it('opens on a board with the columns Queued, Implementing, AI Review, Your Review', async () => {
    openBoard()

    await screen.findByRole('region', { name: 'AI Review' })

    expect(
      screen.getAllByRole('region').map((column) => column.getAttribute('aria-label')),
    ).toStrictEqual(['Queued', 'Implementing', 'AI Review', 'Your Review'])
  })

  it.each<{
    readonly situation: string
    readonly run: ExecutionRunSummary
    readonly column: string
    readonly text: string
  }>([
    {
      situation: 'the running time of a run',
      run: RUN,
      column: 'Implementing',
      text: '#409 · EP-1315mSupport nested attributes',
    },
    {
      situation: 'at least 1 minute for a run without an epic and a title',
      run: { ...RUN, totalDurationSeconds: 5, epicSlug: undefined, title: undefined },
      column: 'Implementing',
      text: '#409 · no epic1missue-409',
    },
    {
      situation: 'that a suspended run needs attention',
      run: SUSPENDED_RUN,
      column: 'Implementing',
      text: '#411 · EP-13ATTENTIONPersist serialized state',
    },
    {
      situation: 'that a run failed',
      run: { ...RUN, status: 'failed' },
      column: 'Implementing',
      text: '#409 · EP-13FAILEDSupport nested attributes',
    },
    {
      situation: 'the pull request of a completed run',
      run: RUN_IN_REVIEW,
      column: 'Your Review',
      text: '#410 · EP-13PR #429Save and restore config hashes',
    },
    {
      situation: 'that a completed run without a pull request is done',
      run: { ...RUN_IN_REVIEW, prNumber: undefined },
      column: 'Your Review',
      text: '#410 · EP-13DONESave and restore config hashes',
    },
    {
      situation: 'that a run is queued',
      run: { ...RUN, status: 'queued' },
      column: 'Implementing',
      text: '#409 · EP-13QUEUEDSupport nested attributes',
    },
  ])('shows $situation on its card', async ({ run, column, text }) => {
    openBoard(clientWith(run))

    const cards = await cardsIn(column)

    expect(cards.map((card) => card.textContent)).toStrictEqual([text])
  })

  it('shows the card of a suspended run first in its column', async () => {
    openBoard(clientWith(RUN, SUSPENDED_RUN))

    const cards = await cardsIn('Implementing')

    expect(cards.map((card) => card.textContent)).toStrictEqual([
      expect.stringContaining('#411'),
      expect.stringContaining('#409'),
    ])
  })

  it.each([
    { issueNumber: 410, text: /^#410 · EP-13NEXT/ },
    { issueNumber: 511, text: /^#511 · EP-14READY/ },
    { issueNumber: 512, text: /^#512 · EP-14BLOCKED.*Blocked by #511$/ },
    { issueNumber: 514, text: /^#514 · EP-14TAKEN.*Taken by octocat$/ },
  ])(
    'shows the readiness of the queued ticket #$issueNumber on its card',
    async ({ issueNumber, text }) => {
      openBoard()

      const cards = await cardsIn('Queued')

      expect(
        cards.find((card) => card.textContent.startsWith(`#${String(issueNumber)}`)),
      ).toHaveTextContent(text)
    },
  )

  it('names a blocking ticket that is not on GitHub by its title', async () => {
    const client = clientWith()
    const board = await client.getExecutionBoard()
    vi.spyOn(client, 'getExecutionBoard').mockResolvedValue({
      ...board,
      ticketsToBuild: [
        {
          issueNumber: 512,
          title: 'Read the hashes',
          issueUrl: 'https://github.com/NTCoding/living-architecture/issues/512',
          readiness: 'blocked',
          blockedBy: [
            { issueNumber: 511, title: 'Hash the source files' },
            { title: 'Store the hashes' },
          ],
          takenBy: [],
          recommended: false,
        },
      ],
    })

    openBoard(client)

    expect((await cardsIn('Queued')).map((card) => card.textContent)).toStrictEqual([
      '#512 · no epicBLOCKEDRead the hashesBlocked by #511 and Store the hashes',
    ])
  })

  it('reads no telemetry of a run while the board is open', async () => {
    const client = clientWith(RUN)
    const spansSpy = vi.spyOn(client, 'getRunSpansAndTokens')
    const toolsSpy = vi.spyOn(client, 'getRunToolCalls')
    const transcriptsSpy = vi.spyOn(client, 'getRunTranscripts')

    openBoard(client)

    await screen.findByRole('region', { name: 'AI Review' })
    expect([
      spansSpy.mock.calls.length,
      toolsSpy.mock.calls.length,
      transcriptsSpy.mock.calls.length,
    ]).toStrictEqual([0, 0, 0])
  })

  it('opens the page of a run when the reader presses its card', async () => {
    openBoard()

    await userEvent.click(await screen.findByRole('button', { name: /^#409/ }))

    expect(screen.getByLabelText('Opened page')).toHaveTextContent('/in-progress/issue-409')
  })

  it('opens the page of a queued ticket when the reader presses its card', async () => {
    openBoard()

    await userEvent.click(await screen.findByRole('button', { name: /^#512/ }))

    expect(screen.getByLabelText('Opened page')).toHaveTextContent('/in-progress/queued/512')
  })

  it.each([
    { kind: 'a run', issueNumber: 409, page: '/in-progress/issue-409' },
    { kind: 'a queued ticket', issueNumber: 512, page: '/in-progress/queued/512' },
  ])(
    'opens the page of $kind when the address contains its issue number',
    async ({ issueNumber, page }) => {
      openBoard(clientWith(RUN), `/in-progress?issue=${String(issueNumber)}`)

      expect(await screen.findByLabelText('Opened page')).toHaveTextContent(page)
    },
  )

  it('stays on the board when no ticket has the issue number', async () => {
    openBoard(clientWith(RUN), '/in-progress?issue=9999')

    expect(await screen.findByRole('region', { name: 'AI Review' })).toBeInTheDocument()
  })

  it('shows the started tickets with the suspended ones first in the LIST view', async () => {
    openBoard(clientWith(RUN, RUN_IN_REVIEW, SUSPENDED_RUN))

    await openList()

    expect(screen.getAllByTestId(/^list-run-/).map((row) => row.textContent)).toStrictEqual([
      '#411 · EP-13REQUIRES ATTENTIONPersist serialized state',
      '#409 · EP-13IMPLEMENTING · 15mSupport nested attributes',
      '#410 · EP-13REVIEW PR #429Save and restore config hashes',
    ])
  })

  it('counts the started and the queued tickets in the LIST view', async () => {
    const client = clientWith(RUN, SUSPENDED_RUN)
    const { ticketsToBuild } = await client.getExecutionBoard()
    openBoard(client)

    await openList()

    expect(
      ['Started', 'Queued'].map((title) => screen.getByText(title).parentElement?.textContent),
    ).toStrictEqual(['Started2', `Queued${String(ticketsToBuild.length)}`])
  })

  it('opens the page of a run when the reader presses its row in the LIST view', async () => {
    openBoard()
    await openList()

    await userEvent.click(screen.getByTestId('list-run-409'))

    expect(screen.getByLabelText('Opened page')).toHaveTextContent('/in-progress/issue-409')
  })

  it('opens the page of a queued ticket when the reader presses its row in the LIST view', async () => {
    openBoard()
    await openList()

    await userEvent.click(
      screen.getByRole('button', { name: /^#512 · EP-14 ?BLOCKED.*Blocked by #511$/ }),
    )

    expect(screen.getByLabelText('Opened page')).toHaveTextContent('/in-progress/queued/512')
  })

  it('shows only the tickets of the epic the reader filters by', async () => {
    openBoard()
    await screen.findByRole('button', { name: /^#512/ })

    await userEvent.selectOptions(
      screen.getByLabelText('Filter by epic'),
      'riviere-extraction-workflows-v1',
    )

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /^#512/ })).not.toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: /^#409/ })).toBeInTheDocument()
  })

  it('shows the tickets of every epic when the reader clears the filter', async () => {
    openBoard(clientWith(RUN), '/in-progress?epic=riviere-extraction-workflows-v1')
    await screen.findByRole('button', { name: /^#409/ })

    await userEvent.selectOptions(screen.getByLabelText('Filter by epic'), '')

    expect(await screen.findByRole('button', { name: /^#512/ })).toBeInTheDocument()
  })

  it('shows the board when the reader presses Retry after a load error', async () => {
    const client = clientWith(RUN)
    const originalList = client.listExecutionRuns.bind(client)
    vi.spyOn(client, 'listExecutionRuns')
      .mockRejectedValueOnce(new UnavailableRunsError())
      .mockImplementation(originalList)
    openBoard(client)
    await screen.findByText('In Progress failed to load')

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByRole('region', { name: 'AI Review' })).toBeInTheDocument()
  })

  it('shows the runs with a notice when Can’t connect to GitHub', async () => {
    const client = clientWith(RUN)
    const board = await client.getExecutionBoard()
    vi.spyOn(client, 'getExecutionBoard').mockResolvedValueOnce({
      ...board,
      ticketsToBuild: [],
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    })

    openBoard(client)

    expect(await screen.findByText('Can’t connect to GitHub')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'AI Review' })).toBeInTheDocument()
  })

  it('removes the notice once GitHub answers again', async () => {
    const client = clientWith(RUN)
    const board = await client.getExecutionBoard()
    vi.spyOn(client, 'getExecutionBoard').mockResolvedValueOnce({
      ...board,
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    })
    openBoard(client)
    await screen.findByText('Can’t connect to GitHub')

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))

    await waitFor(() => {
      expect(screen.queryByText('Can’t connect to GitHub')).not.toBeInTheDocument()
    })
  })

  it('says that there is nothing to build when the board is empty', async () => {
    const client = clientWith()
    const board = await client.getExecutionBoard()
    vi.spyOn(client, 'getExecutionBoard').mockResolvedValue({ ...board, ticketsToBuild: [] })

    openBoard(client)

    expect(await screen.findByText('No tickets')).toBeInTheDocument()
  })
})
