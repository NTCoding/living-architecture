import type {
  ExecutionBoard,
  TicketToBuild,
} from '@software-factory/kanban-boards-published-language'

export function openTicket(overrides: Partial<TicketToBuild> = {}): TicketToBuild {
  return {
    issueNumber: 512,
    title: 'Store the result of a role check by hash',
    issueUrl: 'https://github.com/NTCoding/living-architecture/issues/512',
    readiness: 'ready',
    waitsFor: [],
    takenBy: [],
    recommended: false,
    ...overrides,
  }
}

export function boardWith({
  tickets = [],
  runs = [],
  issueTrackerUnavailableReason,
}: {
  readonly tickets?: ExecutionBoard['ticketsToBuild']
  readonly runs?: ExecutionBoard['columns'][number]['runs']
  readonly issueTrackerUnavailableReason?: string
}): ExecutionBoard {
  const columns = [
    { column: 'queued', label: 'Not started' },
    { column: 'implementing', label: 'Implementing' },
    { column: 'ai-review', label: 'AI review' },
    { column: 'human-review', label: 'Your review' },
  ] as const
  return {
    ticketsToBuild: tickets,
    columns: columns.map((group) => ({
      ...group,
      runs: runs.filter((run) => run.boardColumn === group.column),
    })),
    issueTrackerUnavailableReason,
  }
}
