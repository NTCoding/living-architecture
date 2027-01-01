import type {
  AgentConversation,
  ExecutionRunSummary,
  RunReplyKind,
} from '@software-factory/execution-telemetry-published-language'
import { render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FactoryClientProvider } from '../../runtime/factory-context'
import type { LocalFactoryClient } from '../../runtime/local-factory-client'
import { clientWithRun, conversationWith, runWith } from './__fixtures__/client-with-run'
import { AgentConversations } from './agent-conversations'

const SEEN = { number: 511, runId: 'issue-511', version: '07b24d77' }

class RefusedReplyError extends Error {
  constructor() {
    super('The run does something else now.')
    this.name = 'RefusedReplyError'
  }
}

function stoppedRun(
  conversations: readonly AgentConversation[],
  replies: readonly RunReplyKind[] = ['answer'],
): ExecutionRunSummary {
  return runWith({
    status: 'suspended',
    conversations,
    waitsFor: { kind: 'question', replies, ...SEEN },
  })
}

function renderConversations(run: ExecutionRunSummary): {
  readonly client: LocalFactoryClient
  readonly showAgain: (newer: ExecutionRunSummary) => void
} {
  const client = clientWithRun(run)
  const page = (shown: ExecutionRunSummary) => (
    <FactoryClientProvider client={client}>
      <AgentConversations run={shown} />
    </FactoryClientProvider>
  )
  const { rerender } = render(page(run))
  return {
    client,
    showAgain: (newer) => {
      rerender(page(newer))
    },
  }
}

async function openConversation(user: UserEvent, title = '3 old files have no stage') {
  await user.click(screen.getByRole('button', { name: /^Agent conversations/ }))
  await user.click(screen.getByRole('button', { name: (name) => name.startsWith(title) }))
}

describe('AgentConversations', () => {
  it('is collapsed with the number of unresolved conversations next to its title', () => {
    renderConversations(stoppedRun([conversationWith({}), conversationWith({ title: 'B' })]))

    expect(
      screen.getByRole('button', { name: /^Agent conversations ?2 unresolved$/ }),
    ).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('3 old files have no stage')).not.toBeInTheDocument()
  })

  it('says that no agent asked anything', async () => {
    const user = userEvent.setup()
    renderConversations(runWith({}))

    await user.click(screen.getByRole('button', { name: /^Agent conversations ?0 unresolved$/ }))

    expect(screen.getByText('No agent has asked you anything.')).toBeInTheDocument()
  })

  it.each([
    { kind: 'problem' as const, words: 'Problem from the implementer' },
    { kind: 'idea' as const, words: 'Idea from the implementer' },
    { kind: 'improvement' as const, words: 'Improvement from the implementer' },
    { kind: 'approval' as const, words: 'Request for approval from the implementer' },
  ])('describes a conversation as "$words"', async ({ kind, words }) => {
    const user = userEvent.setup()
    renderConversations(stoppedRun([conversationWith({ kind })]))

    await user.click(screen.getByRole('button', { name: /^Agent conversations/ }))

    expect(screen.getByText(words)).toBeInTheDocument()
  })

  it('shows the context, the request and what the agent needs', async () => {
    const user = userEvent.setup()
    renderConversations(stoppedRun([conversationWith({})]))

    await openConversation(user)

    expect(screen.getByText('stage').tagName).toBe('STRONG')
    expect(screen.getByText('Can I delete these files?')).toBeInTheDocument()
    expect(screen.getByText('I need a yes, or the files that I have to keep.')).toBeInTheDocument()
  })

  it('shows who said what', async () => {
    const user = userEvent.setup()
    const messages = [
      { from: 'person' as const, text: 'How big are they?', at: '2026-11-29T09:01:00.000Z' },
      { from: 'agent' as const, text: 'They have 3 KB.', at: '2026-11-29T09:02:00.000Z' },
    ]
    renderConversations(stoppedRun([conversationWith({ messages })]))

    await openConversation(user)

    const said = within(screen.getByRole('list', { name: 'Conversation with the agent' }))
    expect(said.getAllByRole('listitem').map((item) => item.textContent)).toStrictEqual([
      expect.stringMatching(/YouHow big are they\?$/u),
      expect.stringMatching(/implementerThey have 3 KB\.\s*$/u),
    ])
  })

  it('takes no message in a resolved conversation', async () => {
    const user = userEvent.setup()
    renderConversations(stoppedRun([conversationWith({ resolved: true, number: undefined })]))

    await openConversation(user)

    expect(screen.getByText('resolved')).toBeInTheDocument()
    expect(screen.queryByLabelText('Your message')).not.toBeInTheDocument()
  })

  it('sends the message to the conversation where the person wrote it', async () => {
    const user = userEvent.setup()
    const { client } = renderConversations(stoppedRun([conversationWith({ number: 2 })]))
    const replyToRun = vi.spyOn(client, 'replyToRun').mockResolvedValue()
    await openConversation(user)

    await user.type(screen.getByLabelText('Your message'), ' How big are they? ')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    expect(replyToRun).toHaveBeenCalledWith({
      seen: SEEN,
      reply: { kind: 'answer', text: 'How big are they?', conversation: 2 },
    })
  })

  it('shows the message right away while the agent reads it', async () => {
    const user = userEvent.setup()
    const { client } = renderConversations(stoppedRun([conversationWith({})]))
    vi.spyOn(client, 'replyToRun').mockResolvedValue()
    await openConversation(user)

    await user.type(screen.getByLabelText('Your message'), 'How big are they?')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    expect(await screen.findByText('The agent is reading your message')).toBeInTheDocument()
    expect(screen.getByText('How big are they?')).toBeInTheDocument()
    expect(screen.getByText('0 unresolved')).toBeInTheDocument()
  })

  it('shows what the factory recorded once the run is read again', async () => {
    const user = userEvent.setup()
    const run = stoppedRun([conversationWith({})])
    const { client, showAgain } = renderConversations(run)
    vi.spyOn(client, 'replyToRun').mockResolvedValue()
    await openConversation(user)
    await user.type(screen.getByLabelText('Your message'), 'How big are they?')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await screen.findByText('The agent is reading your message')

    showAgain({ ...run, updatedAt: '2026-11-29T09:05:00.000Z' })

    expect(screen.queryByText('The agent is reading your message')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Your message')).toHaveValue('')
  })

  it.each([
    { button: 'Approve', kind: 'approve' as const, words: 'Approved.' },
    { button: 'Continue', kind: 'continue' as const, words: 'Carry on.' },
    { button: 'Go on without it', kind: 'skip' as const, words: 'Go on without it.' },
  ])('sends the decision after a click on $button', async ({ button, kind, words }) => {
    const user = userEvent.setup()
    const { client } = renderConversations(stoppedRun([conversationWith({})], [kind, 'answer']))
    const replyToRun = vi.spyOn(client, 'replyToRun').mockResolvedValue()
    await openConversation(user)

    await user.click(screen.getByRole('button', { name: button }))

    expect(replyToRun).toHaveBeenCalledWith({ seen: SEEN, reply: { kind } })
    expect(await screen.findByText('The run carries on')).toBeInTheDocument()
    expect(screen.getByText(words)).toBeInTheDocument()
  })

  it('keeps the open conversation open when a newer one has the same title', async () => {
    const user = userEvent.setup()
    const older = conversationWith({ title: 'The plan changed', context: 'The first change.' })
    const newer = { ...older, context: 'The second change.' }
    const { showAgain } = renderConversations(stoppedRun([older]))
    await openConversation(user, 'The plan changed')

    showAgain(stoppedRun([newer, { ...older, resolved: true }]))

    expect(screen.getByText('The first change.')).toBeInTheDocument()
    expect(screen.queryByText('The second change.')).not.toBeInTheDocument()
  })

  it('has no field for a message when the run takes only a decision', async () => {
    const user = userEvent.setup()
    renderConversations(stoppedRun([conversationWith({})], ['approve']))

    await openConversation(user)

    expect(screen.queryByLabelText('Your message')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Send' })).not.toBeInTheDocument()
  })

  it('keeps the message when the factory refuses it', async () => {
    const user = userEvent.setup()
    const { client } = renderConversations(stoppedRun([conversationWith({})]))
    vi.spyOn(client, 'replyToRun').mockRejectedValue(new RefusedReplyError())
    await openConversation(user)

    await user.type(screen.getByLabelText('Your message'), 'Delete them.')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    expect(await screen.findByText('The run does something else now.')).toBeInTheDocument()
    expect(screen.getByLabelText('Your message')).toHaveValue('Delete them.')
  })
})
