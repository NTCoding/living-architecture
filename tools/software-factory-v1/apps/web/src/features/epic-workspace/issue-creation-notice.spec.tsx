import type {
  CommentThreadSnapshot,
  PlanningStagePhase,
} from '@software-factory/planning-published-language'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { FactoryMilestoneTicketsData } from '../../runtime/factory-client'
import type { AbsentAgent } from './absent-agent'
import { IssueCreationNotice } from './issue-creation-notice'

const WAITING_FOR_ISSUES: PlanningStagePhase = {
  status: 'preparing',
  preparation: 'github-issues',
  waitingOn: 'agent',
}

const TICKETS: FactoryMilestoneTicketsData = {
  epicSlug: 'role-cache',
  deliveryPlan: 'present',
  availability: { status: 'available' },
  milestones: [
    {
      code: 'M1',
      title: 'Foundation',
      deliverables: [
        { code: 'D1.1', title: 'Build the store', ticketNumber: 501, changeRequests: [] },
        { code: 'D1.2', title: 'Wire the adapter', changeRequests: [] },
        { code: 'D1.3', title: 'Read it back', changeRequests: [] },
      ],
      mergedCount: 0,
      totalCount: 3,
    },
  ],
  unassignedTickets: [],
  changeRequests: [],
}

function threadOn(
  docType: CommentThreadSnapshot['docType'],
  status: CommentThreadSnapshot['status'],
): CommentThreadSnapshot {
  return {
    id: 'T-01',
    epicSlug: 'role-cache',
    docType,
    anchor: { quote: 'D1.2', prefix: '', suffix: '', headingPath: 'D1.2: Wire the adapter' },
    anchorState: 'attached',
    status,
    messages: [],
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
  }
}

function renderNotice(input: {
  readonly phase?: PlanningStagePhase
  readonly data?: FactoryMilestoneTicketsData | undefined
  readonly threads?: readonly CommentThreadSnapshot[]
  readonly absentAgent?: AbsentAgent
}): void {
  render(
    <IssueCreationNotice
      row={{
        stage: 'task-creation',
        ordinal: 7,
        label: 'Task creation',
        agentWork: 'Opens the GitHub issues.',
        state: 'current',
        documentType: undefined,
        phase: input.phase ?? WAITING_FOR_ISSUES,
      }}
      data={'data' in input ? input.data : TICKETS}
      threads={input.threads ?? []}
      absentAgent={input.absentAgent}
    />,
  )
}

describe('IssueCreationNotice', () => {
  it('lists the deliverables that still wait for their GitHub issue', () => {
    renderNotice({})

    expect(
      screen.getByText('1 of 3 deliverables have their GitHub issue. Still waiting: D1.2, D1.3.'),
    ).toBeInTheDocument()
  })

  it('lists the deliverables that wait along with the missing agent', () => {
    renderNotice({ absentAgent: { kind: 'never-seen' } })

    expect(screen.getByRole('alert')).toHaveTextContent(
      'No agent is connected1 of 3 deliverables have their GitHub issue. Still waiting: D1.2, D1.3. Start your agent',
    )
  })

  it('links to the delivery plan while a comment on it is open', () => {
    renderNotice({ threads: [threadOn('delivery', 'open')] })

    expect(screen.getByRole('link', { name: 'Open the delivery plan' })).toHaveAttribute(
      'href',
      '?stage=delivery-planning',
    )
  })

  it.each([
    {
      comment: 'a resolved comment on the delivery plan',
      thread: threadOn('delivery', 'resolved'),
    },
    { comment: 'an open comment on the PRD', thread: threadOn('prd', 'open') },
  ])('does not wait for the reader because of $comment', ({ thread }) => {
    renderNotice({ threads: [thread] })

    expect(screen.queryByText('The agent waits for you')).not.toBeInTheDocument()
  })

  it('shows nothing once every deliverable has its GitHub issue', () => {
    renderNotice({ phase: { status: 'drafting' } })

    expect(document.body.textContent).toBe('')
  })

  it.each([
    { loaded: 'no tickets', data: undefined },
    {
      loaded: 'the tickets from before the plan was approved',
      data: { ...TICKETS, milestones: [] },
    },
    {
      loaded: 'the tickets from before a deliverable was added',
      data: {
        ...TICKETS,
        milestones: TICKETS.milestones.map((milestone) => ({
          ...milestone,
          deliverables: milestone.deliverables.slice(0, 1),
        })),
      },
    },
  ])('shows nothing while the page has $loaded', ({ data }) => {
    renderNotice({ data })

    expect(document.body.textContent).toBe('')
  })
})
