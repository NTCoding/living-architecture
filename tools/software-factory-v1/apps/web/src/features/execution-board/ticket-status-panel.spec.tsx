import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FactoryClientProvider } from '../../runtime/factory-context'
import type { LocalFactoryClient } from '../../runtime/local-factory-client'
import { clientWithRun, runWith } from './__fixtures__/client-with-run'
import { TicketStatusPanel } from './ticket-status-panel'

const SETTINGS = { model: 'demo/model', observerModel: 'demo/observer', thinking: 'high' }
const REVIEWED: Partial<ExecutionRunSummary> = {
  status: 'completed',
  prNumber: 552,
  prUrl: 'https://github.com/pull/552',
  verdicts: [
    { reviewer: 'arch', status: 'passed' },
    { reviewer: 'bugs', status: 'passed' },
    { reviewer: 'coderabbit', status: 'passed' },
  ],
}

function renderPanel(run: Partial<ExecutionRunSummary>): LocalFactoryClient {
  const client = clientWithRun(run)
  render(
    <FactoryClientProvider client={client}>
      <TicketStatusPanel run={runWith(run)} settings={undefined} />
    </FactoryClientProvider>,
  )
  return client
}

function resultsOfReview(): readonly string[] {
  return within(screen.getByRole('list', { name: 'Results of the review' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)
}

describe('TicketStatusPanel', () => {
  it('shows the command that runs, the folder and what the person has to do', () => {
    renderPanel({
      activity: { doing: 'Running the tests', subject: 'pnpm nx test riviere-cli' },
      worktree: '.factory/worktrees/issue-511',
    })

    expect(screen.getByText('pnpm nx test riviere-cli').parentElement).toHaveTextContent(
      'Running the tests: pnpm nx test riviere-cli',
    )
    expect(screen.getByText('.factory/worktrees/issue-511').tagName).toBe('CODE')
    expect(screen.getByText(/^Nothing yet\. You review the pull request/)).toBeInTheDocument()
  })

  it('has no buttons while the agents work', () => {
    renderPanel({ status: 'running' })

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('has no buttons and no folder once the issue is closed', () => {
    renderPanel({ ...REVIEWED, issueClosed: true, worktree: '.factory/worktrees/issue-511' })

    expect(screen.getByRole('heading', { name: 'This ticket is finished' })).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByText('.factory/worktrees/issue-511')).not.toBeInTheDocument()
  })

  it('opens the pull request on GitHub', () => {
    renderPanel(REVIEWED)

    expect(screen.getByRole('link', { name: 'View pull request on GitHub ↗' })).toHaveAttribute(
      'href',
      'https://github.com/pull/552',
    )
  })

  it('offers only to fix the review comments once the agents are done', () => {
    renderPanel(REVIEWED)

    expect(screen.getAllByRole('button').map((button) => button.textContent)).toStrictEqual([
      'Let the agents fix my review comments',
    ])
  })

  it.each([
    {
      button: 'Let the agents fix my review comments',
      start: 'Fix the comments',
      work: 'address-feedback',
      number: 552,
    },
    {
      button: 'Restart implementation',
      start: 'Restart implementation',
      work: 'build-issue',
      number: 511,
    },
  ])('starts $work after a click on "$button"', async ({ button, start, work, number }) => {
    const user = userEvent.setup()
    const client = renderPanel({ ...REVIEWED, status: 'failed' })
    const startRun = vi.spyOn(client, 'startRun').mockResolvedValue({})

    await user.click(screen.getByRole('button', { name: button }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: start }))

    expect(startRun).toHaveBeenCalledWith({
      work,
      number,
      settings: SETTINGS,
      approvals: { plan: true, fixes: true },
    })
  })

  it('offers only to restart when the agents failed without a pull request', () => {
    renderPanel({ status: 'failed' })

    expect(screen.getAllByRole('button').map((button) => button.textContent)).toStrictEqual([
      'Restart implementation',
    ])
  })

  it('shows what the person has to do after the start', async () => {
    const user = userEvent.setup()
    const client = renderPanel({ status: 'failed' })
    vi.spyOn(client, 'startRun').mockResolvedValue({ notice: 'Assign the issue yourself.' })

    await user.click(screen.getByRole('button', { name: 'Restart implementation' }))
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Restart implementation' }),
    )

    expect(await screen.findByText('Assign the issue yourself.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('starts nothing after a click on Cancel', async () => {
    const user = userEvent.setup()
    renderPanel({ status: 'failed' })

    await user.click(screen.getByRole('button', { name: 'Restart implementation' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  describe('the results of a review', () => {
    it('contain that every agent and every check approved', () => {
      renderPanel({ ...REVIEWED, githubChecks: { status: 'passed', failed: [] } })

      expect(resultsOfReview()).toStrictEqual([
        '✓ All 2 AI reviewers approved it',
        '✓ All checks on GitHub passed',
      ])
    })

    it('contain who still has findings', () => {
      renderPanel({
        ...REVIEWED,
        verdicts: [
          { reviewer: 'arch', status: 'findings' },
          { reviewer: 'bugs', status: 'passed' },
          { reviewer: 'coderabbit', status: 'findings' },
        ],
      })

      expect(resultsOfReview()).toStrictEqual([
        '! architecture-review and CodeRabbit still have open findings',
      ])
    })

    it.each([
      { status: 'waiting' as const, result: '! Checks on GitHub are still running' },
      { status: 'left-out' as const, result: '! Not all checks on GitHub passed' },
    ])('contain "$result"', ({ status, result }) => {
      renderPanel({ ...REVIEWED, verdicts: [], githubChecks: { status, failed: [] } })

      expect(resultsOfReview()).toStrictEqual([result])
    })

    it('link to every check that failed', () => {
      renderPanel({
        ...REVIEWED,
        verdicts: [],
        githubChecks: {
          status: 'failed',
          failed: [
            { name: 'main', url: 'https://github.com/runs/1' },
            { name: 'docs', url: 'https://github.com/runs/2' },
          ],
        },
      })

      expect(resultsOfReview()).toStrictEqual(['! Failed checks on GitHub: main ↗, docs ↗'])
      expect(screen.getByRole('link', { name: 'docs ↗' })).toHaveAttribute(
        'href',
        'https://github.com/runs/2',
      )
    })
  })
})
