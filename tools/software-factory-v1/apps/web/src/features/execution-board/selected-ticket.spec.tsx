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

async function notStartedColumn(): Promise<HTMLElement> {
  return screen.findByRole('region', { name: 'Not started' })
}

describe('ExecutionBoardPage tickets to start', () => {
  it('puts the ticket to start next first', async () => {
    openBoard()

    const [first] = within(await notStartedColumn()).getAllByRole('button')

    expect(first).toHaveTextContent(/#410Start this next/)
  })

  it.each([
    { ticket: /^#512/, reason: 'Waits for #511.' },
    { ticket: /^#514/, reason: 'Taken by octocat.' },
  ])('shows why the ticket $ticket is not ready', async ({ ticket, reason }) => {
    openBoard()

    const card = within(await notStartedColumn()).getByRole('button', { name: ticket })

    expect(card).toHaveTextContent(reason)
  })

  it('lists the tickets as a list', async () => {
    const user = userEvent.setup()
    openBoard()
    await notStartedColumn()

    await user.click(screen.getByRole('button', { name: 'List' }))

    expect(screen.getByRole('row', { name: /^#512.*Waits for #511\./ })).toBeInTheDocument()
  })

  it('opens the start window from the address of a ticket', async () => {
    openBoard('/in-progress?issue=512')

    const dialog = await screen.findByRole('dialog', { name: 'Implement ticket #512' })

    expect(dialog).toHaveTextContent('Waits for #511.')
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

    const model = await screen.findByLabelText('Model of the agents')
    await user.clear(model)
    await user.type(model, 'other/model')
    await user.click(screen.getByRole('button', { name: 'Low' }))
    await user.click(screen.getByRole('checkbox', { name: /Wait for my approval/ }))
    await user.click(screen.getByRole('button', { name: 'Start' }))

    expect(startRun).toHaveBeenCalledWith({
      work: 'build-issue',
      number: 511,
      settings: { model: 'other/model', observerModel: 'demo/observer', thinking: 'low' },
      approvals: false,
    })
    expect(await screen.findByText('Ticket #511 starts')).toBeInTheDocument()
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
      expect(dialog).toHaveTextContent('This demo can’t implement tickets.')
    })
  })

  it('opens the start window when the person presses a ticket that is not started', async () => {
    const user = userEvent.setup()
    openBoard()

    await user.click(within(await notStartedColumn()).getByRole('button', { name: /^#511/ }))

    expect(await screen.findByRole('dialog', { name: 'Implement ticket #511' })).toBeVisible()
  })

  it('lets the person start a blocked ticket anyway', async () => {
    const user = userEvent.setup()
    const client = openBoard('/in-progress?issue=512')
    const startRun = vi.spyOn(client, 'startRun').mockResolvedValue({})

    await user.click(await screen.findByRole('button', { name: 'Start anyway' }))

    expect(startRun).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ number: 512 }))
  })

  it('reads the board again when the person closes the window after a refusal', async () => {
    const user = userEvent.setup()
    const client = openBoard('/in-progress?issue=511')
    vi.spyOn(client, 'startRun').mockRejectedValue('no reason')
    await user.click(await screen.findByRole('button', { name: 'Start' }))
    expect(await screen.findByText('The factory gave no reason.')).toBeVisible()
    const readBoard = vi.spyOn(client, 'getExecutionBoard')

    await user.click(screen.getByText('Close'))

    await waitFor(() => {
      expect(readBoard).toHaveBeenCalledWith(undefined)
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows no notice about the plan when GitHub does not answer', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined)
    const client = clientWithRun({ runId: 'issue-407', issueNumber: 407, status: 'completed' })
    vi.spyOn(client, 'getPlanOnGitHub').mockRejectedValue('no network')
    render(<FactoryApp client={client} initialEntries={['/in-progress?issue=511']} />)

    await waitFor(() => {
      expect(info).toHaveBeenCalledWith(
        'GitHub did not say where the plan is.',
        'role-check-incremental-cache',
        'no network',
      )
    })

    expect(screen.getByRole('dialog')).not.toHaveTextContent('The plan is not on the main branch')
  })
})
