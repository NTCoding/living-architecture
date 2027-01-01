import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'
import { clientWithRun } from './__fixtures__/client-with-run'

const WITH_PULL_REQUEST = { prNumber: 552, prUrl: 'https://github.com/pull/552' }
const SETTINGS = { model: 'demo/model', observerModel: 'demo/observer', thinking: 'high' }

function openRun(run: Partial<ExecutionRunSummary>): LocalFactoryClient {
  const client = clientWithRun(run)
  render(<FactoryApp client={client} initialEntries={['/in-progress/issue-511']} />)
  return client
}

describe('RunNextStep', () => {
  it('shows why the agents failed', async () => {
    openRun({ status: 'failed', failureReason: 'The model gave no answer.' })

    expect(await screen.findByText('The model gave no answer.')).toBeInTheDocument()
  })

  it('shows that a run failed without a recorded reason', async () => {
    openRun({ status: 'failed' })

    expect(await screen.findByText('The factory recorded no reason.')).toBeInTheDocument()
  })

  it.each([
    { situation: 'a failed run', run: { status: 'failed' as const } },
    { situation: 'a run of an older factory', run: { status: 'suspended' as const } },
  ])('starts the ticket of $situation again with the same settings', async ({ run }) => {
    const user = userEvent.setup()
    const client = openRun(run)
    const startRun = vi.spyOn(client, 'startRun').mockResolvedValue({})

    await user.click(await screen.findByRole('button', { name: 'Start again' }))
    await user.click(screen.getByRole('button', { name: 'Start' }))

    expect(startRun).toHaveBeenCalledWith({
      work: 'build-issue',
      number: 511,
      settings: SETTINGS,
      approvals: true,
    })
  })

  it.each([
    { button: 'Let the agents address the comments', work: 'address-feedback', number: 552 },
    { button: 'Run the AI review again', work: 'review-pull-request', number: 552 },
    { button: 'Implement the ticket again', work: 'build-issue', number: 511 },
  ])('starts $work after a click on "$button"', async ({ button, work, number }) => {
    const user = userEvent.setup()
    const client = openRun({ status: 'completed', ...WITH_PULL_REQUEST })
    const startRun = vi.spyOn(client, 'startRun').mockResolvedValue({})

    await user.click(await screen.findByRole('button', { name: button }))
    await user.click(screen.getByRole('button', { name: 'Start' }))

    expect(startRun).toHaveBeenCalledWith({
      work,
      number,
      settings: SETTINGS,
      approvals: true,
    })
  })

  it('offers the pull request while it waits for the review of the person', async () => {
    openRun({ status: 'running', boardColumn: 'human-review', ...WITH_PULL_REQUEST })

    expect(
      await screen.findByRole('heading', { name: 'Pull request #552 is ready for your review' }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Open the pull request' })).toHaveAttribute(
      'href',
      WITH_PULL_REQUEST.prUrl,
    )
  })

  it('offers the open pull request of agents that failed', async () => {
    openRun({ status: 'failed', prNumber: 552 })

    expect(await screen.findByRole('heading', { name: 'Pull request #552 is open' })).toBeVisible()
    expect(screen.queryByRole('link', { name: 'Open the pull request' })).not.toBeInTheDocument()
  })

  it('starts nothing when the person closes the window', async () => {
    const user = userEvent.setup()
    openRun({ status: 'failed' })

    await user.click(await screen.findByRole('button', { name: 'Start again' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows what the person has to do after the start', async () => {
    const user = userEvent.setup()
    const client = openRun({ status: 'failed' })
    vi.spyOn(client, 'startRun').mockResolvedValue({ notice: 'Assign the issue yourself.' })

    await user.click(await screen.findByRole('button', { name: 'Start again' }))
    await user.click(screen.getByRole('button', { name: 'Start' }))

    expect(await screen.findByText('Assign the issue yourself.')).toBeInTheDocument()
  })

  it.each([
    { situation: 'a working run', run: { status: 'running' as const, ...WITH_PULL_REQUEST } },
    {
      situation: 'a run whose issue is closed',
      run: { status: 'completed' as const, issueClosed: true, ...WITH_PULL_REQUEST },
    },
  ])('offers nothing for $situation', async ({ run }) => {
    openRun(run)

    await screen.findByRole('heading', { name: 'Store the file hashes' })
    expect(screen.queryByRole('button', { name: 'Let the agents address the comments' })).toBeNull()
  })
})
