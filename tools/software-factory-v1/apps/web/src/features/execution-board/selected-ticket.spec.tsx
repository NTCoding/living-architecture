import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'
import { clientWithRun } from './__fixtures__/client-with-run'

function openBoard(address = '/in-progress'): LocalFactoryClient {
  const client = clientWithRun({ runId: 'issue-407', issueNumber: 407, status: 'completed' })
  render(<FactoryApp client={client} initialEntries={[address]} />)
  return client
}

async function queuedColumn(): Promise<HTMLElement> {
  return screen.findByRole('region', { name: 'Queued' })
}

describe('ExecutionBoardPage tickets to build', () => {
  it('puts the ticket to build next first', async () => {
    openBoard()

    const [first] = within(await queuedColumn()).getAllByRole('button')

    expect(first).toHaveTextContent(/#410 · D2\.2.*BUILD NEXT/)
  })

  it.each([
    { ticket: /#512/, reason: 'Waits for D1.1.' },
    { ticket: /#514/, reason: 'Taken by octocat.' },
  ])('shows why the ticket $ticket is not ready', async ({ ticket, reason }) => {
    openBoard()

    const card = within(await queuedColumn()).getByRole('button', { name: ticket })

    expect(card).toHaveTextContent(reason)
  })

  it('lists the tickets in the LIST view', async () => {
    const user = userEvent.setup()
    openBoard()
    await queuedColumn()

    await user.click(screen.getByRole('button', { name: 'LIST' }))

    expect(screen.getByRole('button', { name: /#512.*Waits for D1\.1\./ })).toBeInTheDocument()
  })

  it('opens the start window from the address of a ticket', async () => {
    openBoard('/in-progress?issue=512')

    const dialog = await screen.findByRole('dialog', { name: 'Build issue #512' })

    expect(dialog).toHaveTextContent('Waits for D1.1.')
  })

  it('links to the epic while its plan is not on the main branch', async () => {
    openBoard('/in-progress?issue=511')

    const dialog = within(await screen.findByRole('dialog'))

    expect(await dialog.findByRole('link', { name: 'Open the epic' })).toHaveAttribute(
      'href',
      expect.stringContaining('/epics/'),
    )
  })

  it('shows no notice about a plan on the main branch', async () => {
    const client = clientWithRun({ runId: 'issue-407', issueNumber: 407, status: 'completed' })
    const readPlan = vi.spyOn(client, 'getPlanOnGitHub').mockResolvedValue({ status: 'on-main' })
    render(<FactoryApp client={client} initialEntries={['/in-progress?issue=511']} />)

    await screen.findByRole('dialog')
    await waitFor(() => {
      expect(readPlan).toHaveBeenCalledWith(expect.any(String))
    })

    expect(screen.queryByText('The plan is not on the main branch')).not.toBeInTheDocument()
  })

  it('closes the start window after a click on Cancel', async () => {
    const user = userEvent.setup()
    openBoard('/in-progress?issue=511')

    await user.click(await screen.findByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('starts the ticket with what the person chose', async () => {
    const user = userEvent.setup()
    const client = openBoard('/in-progress?issue=511')
    const startRun = vi.spyOn(client, 'startRun').mockResolvedValue({})

    const model = await screen.findByLabelText('Model')
    await user.clear(model)
    await user.type(model, 'other/model')
    await user.click(screen.getByRole('button', { name: 'LOW' }))
    await user.click(screen.getByRole('checkbox', { name: /Wait for me to approve the plan/ }))
    await user.click(screen.getByRole('button', { name: 'Start' }))

    expect(startRun).toHaveBeenCalledWith({
      work: 'build-issue',
      number: 511,
      settings: { model: 'other/model', observerModel: 'demo/observer', thinking: 'low' },
      approvals: false,
    })
    expect(await screen.findByText('Issue #511 starts')).toBeInTheDocument()
  })

  it('shows on the board what the person has to do after the start', async () => {
    const user = userEvent.setup()
    const client = openBoard('/in-progress?issue=511')
    vi.spyOn(client, 'startRun').mockResolvedValue({ notice: 'Assign the issue yourself.' })

    await user.click(await screen.findByRole('button', { name: 'Start' }))

    expect(await screen.findByText('Assign the issue yourself.')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  it('shows in the start window why the factory refused to start', async () => {
    const user = userEvent.setup()
    openBoard('/in-progress?issue=511')

    await user.click(await screen.findByRole('button', { name: 'Start' }))

    const dialog = await screen.findByRole('dialog')
    await waitFor(() => {
      expect(dialog).toHaveTextContent('The demo in the browser builds nothing.')
    })
  })
})
