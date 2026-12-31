import { vi } from 'vitest'
import type { FollowRun, FollowRunInput, FollowRunResult } from '../follow-run'

type Collaborators = ConstructorParameters<typeof FollowRun>[0]

export const planRequest = {
  kind: 'plan',
  plan: '### 1. Do it',
  question: null,
  scopeChanges: [],
  earlierWords: [],
}

export const questionRequest = { kind: 'question', question: 'Which port?' }

export const stoppedRequest = { kind: 'stopped', reason: 'The implementer ran out of time.' }

export const finishedState = {
  pullRequestNumber: 601,
  pullRequestUrl: 'https://github.test/pull/601',
  reviewerStatuses: { 'code-review': 'APPROVED' },
  limitReached: false,
  coderabbitStatus: 'reviewed' as const,
  openThreads: [],
  changesRequestedBy: [],
}

export const finishedRun = {
  workflow: 'start-implementation' as const,
  runId: 'issue-600',
  number: 600,
  ending: { kind: 'finished' as const, ...finishedState },
}

/** Everything around a followed run. Every run finishes and nobody answers unless a test differs. */
export function aroundARun(overrides: Partial<Collaborators> = {}) {
  return {
    start: vi.fn<Collaborators['start']>(async () => ({
      kind: 'finished',
      result: finishedState,
    })),
    resume: vi.fn<Collaborators['resume']>(async () => ({
      kind: 'finished',
      result: finishedState,
    })),
    notifyPerson: vi.fn<Collaborators['notifyPerson']>(async () => undefined),
    askPerson: vi.fn<NonNullable<Collaborators['askPerson']>>(async () => null),
    useObserverModel: vi.fn<Collaborators['useObserverModel']>(),
    ...overrides,
  }
}

export function followedRun(overrides: Partial<FollowRunInput> = {}): FollowRunInput {
  return {
    workflow: 'start-implementation',
    runId: 'issue-600',
    observerModel: 'zai/glm-5.3-flash',
    interactive: false,
    begin: { kind: 'start', input: { issueNumber: 600 } },
    ...overrides,
  }
}

export function followsToTheEnd() {
  return vi.fn<(input: FollowRunInput) => Promise<FollowRunResult>>(async () => finishedRun)
}
