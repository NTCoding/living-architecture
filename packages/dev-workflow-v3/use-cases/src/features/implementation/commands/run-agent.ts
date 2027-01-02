import type { z } from 'zod'
import {
  AgentConversation,
  PersonRequest,
  ReadOnlyWorktree,
} from '@living-architecture/dev-workflow-v3-domain-model'

const SHOWN_OF_THE_TEXT = 300
/** The longest step of a real run took 80 seconds, and a full check of the repository 5 minutes. */
const STEP_LIMIT_MINUTES = 15
const WORK_IS_KEPT = 'Everything that I did so far is kept.'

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
  /** An agent that reads the work of an outsider doesn't get a shell. */
  readonly workspaceAccess: 'write' | 'read' | 'read-without-shell'
  readonly responseSchema: z.ZodType<unknown> | null
  readonly maxSteps: number
  readonly timeBudgetMs: number
  /** An agent that works longer than this on one step is stuck. */
  readonly stepLimitMs: number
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
  /** An agent that reads the work of an outsider doesn't get a shell. */
  readonly access: 'write' | 'read' | 'read-without-shell'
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

/** @riviere-role domain-error */
class AgentWaitsForNothing extends Error {
  constructor(agentId: string) {
    super(`The ${agentId} stopped without saying what it needs from a person.`)
    this.name = 'AgentWaitsForNothing'
  }
}

/**
 * Lets one agent do one piece of work with the guidance of the repository it works in.
 *
 * @riviere-role command-use-case
 */
export class RunAgent {
  /** The worktrees that an agent changed without permission, with the state to go back to. */
  private readonly changedWorktrees = new Map<string, ReadOnlyWorktree>()

  constructor(
    private readonly generate: (input: AgentGenerationInput) => Promise<AgentGenerationResult>,
    private readonly readRepoGuidance: (workspacePath: string) => string,
    /** The commit and the changes of a worktree, so a difference shows that something changed. */
    private readonly readWorktreeState: (worktreePath: string) => Promise<string>,
  ) {}

  async execute<Answer>(input: RunAgentInput<Answer>): Promise<RunAgentResult<Answer>> {
    const response = await this.withoutChanges(input, () => this.letAgentAnswer(input))
    return outcomeOf(input, response)
  }

  private async letAgentAnswer<Answer>(
    input: RunAgentInput<Answer>,
  ): Promise<AgentGenerationResult> {
    return await this.generate({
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
      workspaceAccess: input.access,
      responseSchema: input.answerSchema,
      maxSteps: input.maxSteps,
      timeBudgetMs: input.timeBudgetMs,
      stepLimitMs: STEP_LIMIT_MINUTES * 60_000,
    })
  }

  /** Makes sure that an agent that may only read left the worktree as it was. */
  private async withoutChanges<Answer>(
    input: RunAgentInput<Answer>,
    work: () => Promise<AgentGenerationResult>,
  ): Promise<AgentGenerationResult> {
    if (input.access === 'write') return await work()
    const { worktreePath: path, agentId } = input
    const before = await this.readWorktreeState(path)
    const worktree = this.changedWorktrees.get(path) ?? ReadOnlyWorktree.from(path, before)
    worktree.requireUnchanged(before, agentId)
    this.changedWorktrees.delete(path)
    const response = await work()
    const after = await this.readWorktreeState(path)
    if (!worktree.isUnchanged(after)) this.changedWorktrees.set(path, worktree)
    worktree.requireUnchanged(after, agentId)
    return response
  }
}

function outcomeOf<Answer>(
  input: RunAgentInput<Answer>,
  response: AgentGenerationResult,
): RunAgentResult<Answer> {
  if (response.finishReason === 'suspended') {
    const raised = AgentConversation.parseRaised(response.suspendPayload, input.agentId)
    if (raised === null) throw new AgentWaitsForNothing(input.agentId)
    return waiting(PersonRequest.fromQuestions(raised))
  }
  if (response.finishReason === 'aborted') return stopped(input.agentId, 'I ran out of time')
  if (response.finishReason === 'stuck') {
    return stopped(
      input.agentId,
      `I was stuck for ${String(STEP_LIMIT_MINUTES)} minutes`,
      `The model or a command didn't respond. ${WORK_IS_KEPT}`,
    )
  }
  if (response.finishReason === 'tool-calls') return stopped(input.agentId, 'I used all my steps')
  const answer = input.answerSchema.safeParse(response.object)
  if (!answer.success) throw new AgentAnswerUnusable(input.agentId, response)
  return { outcome: { kind: 'answer', answer: answer.data } }
}

function waiting(request: PersonRequest): RunAgentResult<never> {
  return { outcome: { kind: 'waiting', request: request.toJSON() } }
}

function stopped(
  agentId: string,
  title: string,
  context = `My work is not finished. ${WORK_IS_KEPT}`,
): RunAgentResult<never> {
  return waiting(
    PersonRequest.fromStop({
      raisedBy: agentId,
      title,
      context,
      request: 'Should I continue from there?',
      needs: 'Continue, or tell me what to do differently.',
    }),
  )
}
