import type { z } from 'zod'
import { PersonRequest } from '@living-architecture/dev-workflow-v3-domain-model'

const SHOWN_OF_THE_TEXT = 300

/** @riviere-role command-use-case-input */
export interface AgentGenerationInput {
  readonly agentId: string
  readonly model: string
  readonly thinking: string
  readonly instructions: string
  readonly prompt: string
  readonly workspacePath: string | null
  readonly threadId: string | null
  readonly useTools: boolean
  readonly workspaceWritable: boolean
  readonly responseSchema: z.ZodType<unknown> | null
  readonly maxSteps: number
  readonly timeBudgetMs: number
}

/** @riviere-role command-use-case-result-value */
export interface AgentGenerationResult {
  readonly object: unknown
  readonly text: string
  readonly finishReason: string
  readonly suspendPayload: unknown
}

/** @riviere-role command-use-case-input */
export interface RunAgentInput<Answer> {
  readonly agentId: string
  readonly model: string
  readonly thinking: string
  /** The issue or the pull request the agent remembers its work under. */
  readonly subject: string
  readonly brief: string
  readonly prompt: string
  readonly worktreePath: string
  readonly writable: boolean
  readonly answerSchema: z.ZodType<Answer, z.ZodTypeDef, unknown>
  readonly maxSteps: number
  readonly timeBudgetMs: number
}

/** @riviere-role command-use-case-result-value */
export interface WaitingForPerson {
  readonly kind: 'waiting'
  /** What the person has to decide or answer. */
  readonly request: Readonly<Record<string, unknown>>
}

/** @riviere-role command-use-case-result */
export interface RunAgentResult<Answer> {
  readonly outcome: { readonly kind: 'answer'; readonly answer: Answer } | WaitingForPerson
}

/** @riviere-role domain-error */
class AgentAnswerUnusable extends Error {
  constructor(agentId: string, response: AgentGenerationResult) {
    super(
      `The ${agentId} did not return the expected data. finishReason=${response.finishReason} text=${response.text.slice(0, SHOWN_OF_THE_TEXT)}`,
    )
    this.name = 'AgentAnswerUnusable'
  }
}

/**
 * Lets one agent do one piece of work with the guidance of the repository it works in.
 *
 * @riviere-role command-use-case
 */
export class RunAgent {
  constructor(
    private readonly generate: (input: AgentGenerationInput) => Promise<AgentGenerationResult>,
    private readonly readRepoGuidance: (workspacePath: string) => string,
  ) {}

  async execute<Answer>(input: RunAgentInput<Answer>): Promise<RunAgentResult<Answer>> {
    const response = await this.generate({
      agentId: input.agentId,
      model: input.model,
      thinking: input.thinking,
      instructions: [
        this.readRepoGuidance(input.worktreePath),
        'A subdirectory may contain its own AGENTS.md; its rules apply to the files under it.',
        'Read the nearest one before working inside a package.',
        '',
        input.brief,
      ].join('\n'),
      prompt: input.prompt,
      workspacePath: input.worktreePath,
      threadId: `${input.subject}-${input.agentId}`,
      useTools: true,
      workspaceWritable: input.writable,
      responseSchema: input.answerSchema,
      maxSteps: input.maxSteps,
      timeBudgetMs: input.timeBudgetMs,
    })
    if (response.finishReason === 'suspended') {
      return waiting({ kind: 'question', question: questionFrom(response.suspendPayload) })
    }
    if (response.finishReason === 'aborted') {
      return waiting({ kind: 'stopped', reason: stopped(input.agentId, 'ran out of time') })
    }
    if (response.finishReason === 'tool-calls') {
      return waiting({
        kind: 'stopped',
        reason: stopped(input.agentId, 'used all its steps without finishing'),
      })
    }
    const answer = input.answerSchema.safeParse(response.object)
    if (!answer.success) throw new AgentAnswerUnusable(input.agentId, response)
    return { outcome: { kind: 'answer', answer: answer.data } }
  }
}

function waiting(request: Readonly<Record<string, unknown>>): RunAgentResult<never> {
  return { outcome: { kind: 'waiting', request: PersonRequest.parse(request).toJSON() } }
}

function stopped(agentId: string, how: string): string {
  return `The ${agentId} ${how}. The work in the worktree is kept. Continue the run to carry on from it.`
}

function questionFrom(payload: unknown): string {
  if (typeof payload === 'object' && payload !== null && 'question' in payload) {
    if (typeof payload.question === 'string') return payload.question
  }
  return 'The agent is waiting for an answer.'
}
