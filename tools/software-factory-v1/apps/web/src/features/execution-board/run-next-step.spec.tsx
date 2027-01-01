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
  it('shows why a run failed', async () => {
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
    { button: 'Address the comments', work: 'address-feedback', number: 552 },
    { button: 'Review it again', work: 'review-pull-request', number: 552 },
    { button: 'Build the ticket again', work: 'build-issue', number: 511 },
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

    await screen.findByTestId('run-details-511')
    expect(screen.queryByRole('button', { name: 'Address the comments' })).toBeNull()
  })
})
