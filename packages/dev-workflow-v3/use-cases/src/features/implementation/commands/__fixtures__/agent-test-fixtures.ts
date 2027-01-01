import { PersonRequest } from '@living-architecture/dev-workflow-v3-domain-model'
import type {
  AgentGenerationInput,
  AgentGenerationResult,
  RunAgentInput,
  RunAgentResult,
} from '../run-agent'

export function generated(object: unknown): AgentGenerationResult {
  return { object, text: '', finishReason: 'stop', suspendPayload: null }
}

export function stoppedBecause(
  finishReason: string,
  suspendPayload: unknown = null,
): AgentGenerationResult {
  return { object: undefined, text: '', finishReason, suspendPayload }
}

/** What an agent fills in when it asks. */
export function askedQuestion(question: string) {
  return { question, situation: 'Both would work.', options: [], recommendation: null }
}

export function agentAsks(question: string): AgentGenerationResult {
  return stoppedBecause('suspended', askedQuestion(question))
}

/** How the person reads what the agent filled in. */
export function questionText(question: string): string {
  return `${question}\n\nBoth would work.`
}

export const plan = {
  items: [{ name: 'do the thing', description: 'Change the thing, then run its checks.' }],
  needsInput: false,
  question: null,
  scopeChanges: [],
}

export const finishedWork = {
  outcome: 'complete',
  blockedReason: null,
  allWorkCommitted: true,
}

export const pullRequestDraft = {
  commitType: 'feat',
  commitScope: 'factory',
  subject: 'Add a review cycle',
  description: 'This adds the review cycle the factory was missing.',
  problem: 'The factory had no review cycle.',
  acceptanceCriteria: '- a review cycle runs',
  keyChanges: '- the workflow',
  architectureImpact: 'None',
  validation: '- pnpm verify passed',
  notes: 'None',
}

export const committedWork = {
  clean: true,
  hasCommit: true,
  sha: '4d83240f6',
  status: '',
  changedFiles: ['src/order.ts'],
}

export const dirtyWork = {
  clean: false,
  hasCommit: false,
  sha: '',
  status: ' M src/order.ts',
  changedFiles: [],
}

/** An agent that gives the prepared answers one after the other. The last one repeats. */
export function agentThatAnswers(...answers: readonly unknown[]) {
  const asked: Pick<RunAgentInput<unknown>, 'prompt' | 'brief' | 'agentId' | 'access'>[] = []
  const runAgent = async <Answer>(
    input: RunAgentInput<Answer>,
  ): Promise<RunAgentResult<Answer>> => {
    const answer = answers[Math.min(asked.length, answers.length - 1)]
    const { prompt, brief, agentId, access } = input
    asked.push({ prompt, brief, agentId, access })
    return { outcome: { kind: 'answer', answer: input.answerSchema.parse(answer) } }
  }
  return { asked, runAgent }
}

export const waitingForAnswer = {
  outcome: {
    kind: 'waiting',
    request: PersonRequest.parse({ kind: 'question', question: 'Which port?' }).toJSON(),
  },
} as const

export async function agentThatWaits(): Promise<typeof waitingForAnswer> {
  return waitingForAnswer
}

export type Generate = (request: AgentGenerationInput) => Promise<AgentGenerationResult>
