import { vi } from 'vitest'

export const RUN = {
  runId: 'issue-501-35',
  issueNumber: 501,
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 60,
  hasAnomaly: false,
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

export const EPIC = {
  slug: 'epic-a',
  code: 'EP-01',
  title: 'Epic A',
  summary: 'Summary',
  stage: 'prd-approval',
  archiveState: 'active',
  githubIssueNumbers: [501],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

export const DOCUMENT = {
  epicSlug: 'epic-a',
  docType: 'prd',
  title: 'Product Requirements Document',
  markdown: '# PRD',
  revision: 'R1',
  status: 'draft',
  updatedAt: '2026-11-29T09:00:00.000Z',
}

export const THREAD = {
  id: 'T-01',
  epicSlug: 'epic-a',
  docType: 'prd',
  anchor: { quote: 'quote', prefix: '', suffix: '', headingPath: '1' },
  anchorState: 'attached',
  status: 'open',
  messages: [],
  createdAt: '2026-11-29T09:00:00.000Z',
  updatedAt: '2026-11-29T09:00:00.000Z',
}

export const STAGE_RAIL_ROW = {
  stage: 'problem-definition',
  ordinal: 1,
  label: 'Problem definition',
  agentWork: 'Interviews you about the problem.',
  state: 'current',
  humanGate: 'conversation-and-approval',
  documentType: 'problem-definition',
  waiting: { status: 'answers', documentType: 'problem-definition' },
  returnsTo: [],
}

export const NOTICE = {
  id: 'E-01',
  epicSlug: 'epic-a',
  docType: 'prd',
  kind: 'applied',
  summary: 'Applied.',
  createdAt: '2026-11-29T09:00:00.000Z',
  acknowledged: false,
}

export const QUESTIONS = {
  epicSlug: 'epic-a',
  stage: 'problem-definition',
  updatedAt: '2026-11-29T09:00:00.000Z',
  questions: [{ id: 'q-who', question: 'Who has the problem?' }],
}

export const ALL_EPICS_CARD = {
  slug: 'epic-a',
  code: 'EP-01',
  title: 'Epic A',
  summary: 'Summary',
  column: 'planning',
  stage: 'prd-approval',
  openThreadCount: 0,
  mergedTicketCount: 0,
  totalTicketCount: 0,
  activeRunCount: 0,
  hasAnomaly: false,
  updatedAt: '2026-11-29T09:00:00.000Z',
}

export const PLANNING_CARD = {
  slug: 'epic-a',
  code: 'EP-01',
  title: 'Epic A',
  summary: 'Summary',
  stage: 'prd-approval',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  updatedAt: '2026-11-29T09:00:00.000Z',
}

export const SHIPPED_EPIC = {
  slug: 'epic-a',
  code: 'EP-01',
  title: 'Epic A',
  summary: 'Summary',
  mergedTicketCount: 1,
  totalTicketCount: 1,
  updatedAt: '2026-11-29T09:00:00.000Z',
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

export interface FetchCall {
  readonly url: string
  readonly init: RequestInit | undefined
}

export function stubFetch(handler: (call: FetchCall) => Response): FetchCall[] {
  const calls: FetchCall[] = []
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    const call = { url: String(input), init }
    calls.push(call)
    return Promise.resolve(handler(call))
  })
  return calls
}
