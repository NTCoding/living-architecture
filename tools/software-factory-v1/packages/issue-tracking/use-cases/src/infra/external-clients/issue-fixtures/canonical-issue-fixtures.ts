import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'

/** @riviere-role external-client-model */
export interface IssueTrackerFixtureSeed {
  readonly tickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
}

/** @riviere-role external-client-service */
export function createCanonicalIssueFixtures(): IssueTrackerFixtureSeed {
  const tickets: readonly TrackedTicket[] = [
    {
      number: 501,
      title: 'Living CAD shell, navy command bar, X-axis ruler, collapsible rails',
      state: 'closed',
      url: 'https://github.com/NTCoding/living-architecture/issues/501',
      milestoneTitle: 'software-factory-ux',
      labels: ['software-factory'],
      updatedAt: '2026-11-28T09:00:00.000Z',
    },
    {
      number: 502,
      title: 'All Epics + 5/10-stage Planning Board backed by marker.yml',
      state: 'closed',
      url: 'https://github.com/NTCoding/living-architecture/issues/502',
      milestoneTitle: 'software-factory-ux',
      labels: ['software-factory'],
      updatedAt: '2026-11-28T09:30:00.000Z',
    },
    {
      number: 503,
      title: 'Hybrid Markdown canvas + inline agent thread margin',
      state: 'open',
      url: 'https://github.com/NTCoding/living-architecture/issues/503',
      milestoneTitle: 'software-factory-ux',
      labels: ['software-factory'],
      updatedAt: '2026-11-28T10:00:00.000Z',
    },
    {
      number: 504,
      title: 'Read-only Mastra timing ruler + progressive-disclosure span drawer',
      state: 'open',
      url: 'https://github.com/NTCoding/living-architecture/issues/504',
      milestoneTitle: 'software-factory-ux',
      labels: ['software-factory'],
      updatedAt: '2026-11-28T10:10:00.000Z',
    },
    {
      number: 405,
      title: 'Introduce the approved extraction model',
      state: 'closed',
      url: 'https://github.com/NTCoding/living-architecture/issues/405',
      milestoneTitle: 'riviere-extraction-workflows-v1',
      labels: ['extraction'],
      updatedAt: '2026-11-27T11:00:00.000Z',
    },
    {
      number: 407,
      title: 'Retire old aggregate',
      state: 'open',
      url: 'https://github.com/NTCoding/living-architecture/issues/407',
      milestoneTitle: 'riviere-extraction-workflows-v1',
      labels: ['extraction'],
      updatedAt: '2026-11-28T08:30:00.000Z',
    },
    {
      number: 409,
      title: 'Load a named workflow as RiviereProject',
      state: 'open',
      url: 'https://github.com/NTCoding/living-architecture/issues/409',
      milestoneTitle: 'riviere-extraction-workflows-v1',
      labels: ['extraction'],
      updatedAt: '2026-11-28T11:00:00.000Z',
    },
    {
      number: 410,
      title: 'Emit structured run logs',
      state: 'open',
      url: 'https://github.com/NTCoding/living-architecture/issues/410',
      milestoneTitle: 'riviere-extraction-workflows-v1',
      labels: ['extraction'],
      updatedAt: '2026-11-28T11:05:00.000Z',
    },
    {
      number: 411,
      title: 'Persist workflow snapshot checkpoints',
      state: 'open',
      url: 'https://github.com/NTCoding/living-architecture/issues/411',
      milestoneTitle: 'riviere-extraction-workflows-v1',
      labels: ['extraction'],
      updatedAt: '2026-11-28T11:10:00.000Z',
    },
    {
      number: 412,
      title: 'Reject invalid workflows',
      state: 'closed',
      url: 'https://github.com/NTCoding/living-architecture/issues/412',
      milestoneTitle: 'riviere-extraction-workflows-v1',
      labels: ['extraction'],
      updatedAt: '2026-11-28T11:15:00.000Z',
    },
    {
      number: 425,
      title: 'Automated PR comments showing flow-level changes',
      state: 'open',
      url: 'https://github.com/NTCoding/living-architecture/issues/425',
      milestoneTitle: 'pr-architecture-diff-summaries',
      labels: ['living-docs'],
      updatedAt: '2026-11-28T09:45:00.000Z',
    },
  ]

  const changeRequests: readonly ChangeRequest[] = [
    {
      number: 551,
      title: 'feat(web): Living CAD shell',
      state: 'merged',
      isDraft: false,
      url: 'https://github.com/NTCoding/living-architecture/pull/551',
      linkedTicketNumbers: [501],
      reviewDecision: 'approved',
      updatedAt: '2026-11-28T09:00:00.000Z',
    },
    {
      number: 552,
      title: 'feat(web): All Epics & Planning Board',
      state: 'merged',
      isDraft: false,
      url: 'https://github.com/NTCoding/living-architecture/pull/552',
      linkedTicketNumbers: [502],
      reviewDecision: 'approved',
      updatedAt: '2026-11-28T09:30:00.000Z',
    },
    {
      number: 431,
      title: 'feat(extract-ts): load named workflow as RiviereProject',
      state: 'open',
      isDraft: false,
      url: 'https://github.com/NTCoding/living-architecture/pull/431',
      linkedTicketNumbers: [409],
      reviewDecision: 'changes-requested',
      updatedAt: '2026-11-28T11:00:00.000Z',
    },
    {
      number: 429,
      title: 'refactor(extract-ts): retire ExtractionProject aggregate',
      state: 'merged',
      isDraft: false,
      url: 'https://github.com/NTCoding/living-architecture/pull/429',
      linkedTicketNumbers: [407],
      reviewDecision: 'approved',
      updatedAt: '2026-11-28T10:50:00.000Z',
    },
    {
      number: 425,
      title: 'feat(living-docs): PR architecture diff summary comment',
      state: 'open',
      isDraft: false,
      url: 'https://github.com/NTCoding/living-architecture/pull/425',
      linkedTicketNumbers: [425],
      reviewDecision: 'approved',
      updatedAt: '2026-11-28T09:45:00.000Z',
    },
  ]

  return { tickets, changeRequests }
}
