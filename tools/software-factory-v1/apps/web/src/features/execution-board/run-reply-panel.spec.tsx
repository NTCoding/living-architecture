import type { RunWait } from '@software-factory/execution-telemetry-published-language'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'
import { clientWithRun } from './__fixtures__/client-with-run'

const PLAN: RunWait = {
  kind: 'plan',
  text: '## Plan\n\n1. Hash the files.',
  replies: ['approve', 'change'],
  number: 511,
  runId: 'issue-511',
  version: '07b24d77',
}

const SEEN = { number: 511, runId: 'issue-511', version: '07b24d77' }

function openRunThatWaits(wait: RunWait): LocalFactoryClient {
  const client = clientWithRun({ status: 'suspended', waitsFor: wait })
  render(<FactoryApp client={client} initialEntries={['/in-progress/issue-511']} />)
  return client
}

describe('RunReplyPanel', () => {
  it('shows the plan as formatted text', async () => {
    openRunThatWaits(PLAN)

    expect(
      await screen.findByRole('heading', { name: 'Do you approve this plan?' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Hash the files.').tagName).toBe('LI')
  })

  it.each([
    { kind: 'responses' as const, heading: 'Do you approve these responses?' },
    { kind: 'question' as const, heading: 'The agents have a question for you' },
    { kind: 'stopped' as const, heading: 'The agents stopped before they were done' },
  ])('heads a wait for $kind with "$heading"', async ({ kind, heading }) => {
    openRunThatWaits({ ...PLAN, kind })

    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument()
  })

  it.each([
    { button: 'Approve', reply: { kind: 'approve' as const } },
    { button: 'Continue', reply: { kind: 'continue' as const } },
  ])('sends the reply after a click on $button', async ({ button, reply }) => {
    const user = userEvent.setup()
    const client = openRunThatWaits({ ...PLAN, replies: [reply.kind] })
    const replyToRun = vi.spyOn(client, 'replyToRun').mockResolvedValue()

    await user.click(await screen.findByRole('button', { name: button }))

    expect(replyToRun).toHaveBeenCalledWith({ seen: SEEN, reply })
    expect(await screen.findByText('The agents continue with your reply')).toBeInTheDocument()
  })

  it('sends the changes that the person asks for', async () => {
    const user = userEvent.setup()
    const client = openRunThatWaits(PLAN)
    const replyToRun = vi.spyOn(client, 'replyToRun').mockResolvedValue()

    await user.click(await screen.findByRole('button', { name: 'Request changes' }))
    await user.type(screen.getByLabelText('What has to change?'), 'Use SHA-256.')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    expect(replyToRun).toHaveBeenCalledWith({
      seen: SEEN,
      reply: { kind: 'change', text: 'Use SHA-256.' },
    })
  })

  it('has the field for the answer to a question open from the start', async () => {
    const user = userEvent.setup()
    const client = openRunThatWaits({ ...PLAN, kind: 'question', replies: ['answer'] })
    const replyToRun = vi.spyOn(client, 'replyToRun').mockResolvedValue()

    await user.type(await screen.findByLabelText('Your answer'), 'Use SHA-256.')
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Send' }))

    expect(replyToRun).toHaveBeenCalledWith({
      seen: SEEN,
      reply: { kind: 'answer', text: 'Use SHA-256.' },
    })
  })

  it('offers the answer beside other replies as a button', async () => {
    const user = userEvent.setup()
    openRunThatWaits({ ...PLAN, kind: 'question', replies: ['answer', 'continue'] })

    await user.click(await screen.findByRole('button', { name: 'Answer' }))

    expect(screen.getByLabelText('Your answer')).toBeVisible()
  })

  it('sends nothing while the text is empty', async () => {
    const user = userEvent.setup()
    openRunThatWaits(PLAN)

    await user.click(await screen.findByRole('button', { name: 'Request changes' }))

    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
  })

  it('goes back to the replies after a click on Cancel', async () => {
    const user = userEvent.setup()
    openRunThatWaits(PLAN)

    await user.click(await screen.findByRole('button', { name: 'Request changes' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()
  })

  it('shows the reason when the factory refuses a reply', async () => {
    const user = userEvent.setup()
    openRunThatWaits(PLAN)

    await user.click(await screen.findByRole('button', { name: 'Approve' }))

    expect(await screen.findByText('Your reply was not sent')).toBeInTheDocument()
    expect(screen.getByText(/This demo can’t implement tickets/)).toBeInTheDocument()
  })

  it('keeps the written text when the factory refuses it', async () => {
    const user = userEvent.setup()
    openRunThatWaits(PLAN)

    await user.click(await screen.findByRole('button', { name: 'Request changes' }))
    await user.type(screen.getByLabelText('What has to change?'), 'Use SHA-256.')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await screen.findByText('Your reply was not sent')

    expect(screen.getByLabelText('What has to change?')).toHaveValue('Use SHA-256.')
  })
})
