import { vi } from 'vitest'
import { PersonRequest } from '@living-architecture/dev-workflow-v3-domain-model'
import type { FollowRun, FollowRunInput, FollowRunResult } from '../follow-run'
import { raised } from './agent-test-fixtures'

type Collaborators = ConstructorParameters<typeof FollowRun>[0]

const conversation = { ...raised('Which port?'), raisedBy: 'implementer' }

export const planRequest = PersonRequest.fromPlan({
  plan: '### 1. Do it',
  summary: 'It gets done.',
  url: 'https://github.test/issues/600#issuecomment-1',
  scopeChanges: [],
  isChanged: false,
}).toJSON()

export const questionRequest = { kind: 'question', conversations: [conversation] }

export const stoppedRequest = {
  kind: 'stopped',
  conversations: [{ ...conversation, title: 'I ran out of time' }],
}

export const finishedState = {
  pullRequestNumber: 601,
  pullRequestUrl: 'https://github.test/pull/601',
  reviewerStatuses: { 'code-review': 'APPROVED' },
  limitReached: false,
  coderabbitStatus: 'reviewed' as const,
  githubChecks: 'passed' as const,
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
    restart: vi.fn<Collaborators['restart']>(async () => ({
      kind: 'finished',
      result: finishedState,
    })),
    readHeadBranch: async () => 'issue-455-add-a-review-cycle',
    workAloneOnBranch: async <Result>(_subject: string, work: () => Promise<Result>) =>
      await work(),
    announce: vi.fn<Collaborators['announce']>(),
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

/** Lets every command work, because no other command works on the same number. */
export async function undisturbed<Result>(
  _number: number,
  work: () => Promise<Result>,
): Promise<Result> {
  return await work()
}

export class AnotherCommandWorks extends Error {}

export async function disturbed(): Promise<never> {
  throw new AnotherCommandWorks()
}

export function followsToTheEnd() {
  return vi.fn<(input: FollowRunInput) => Promise<FollowRunResult>>(async () => finishedRun)
}
