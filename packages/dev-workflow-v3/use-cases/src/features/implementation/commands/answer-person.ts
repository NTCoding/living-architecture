import { z } from 'zod'
import {
  AgentConversation,
  ConversationGuide,
  PersonRequest,
} from '@living-architecture/dev-workflow-v3-domain-model'
import type { RunAgentInput, RunAgentResult } from './run-agent'

const TIME_BUDGET_MS = 15 * 60 * 1000

const ANSWER_SCHEMA = z.object({
  understood: z.enum(['question', 'decision']),
  answer: z.string().trim().min(1),
})

/** @riviere-role command-use-case-input */
export interface AnswerPersonInput {
  readonly model: string
  readonly thinking: string
  readonly worktreePath: string
  /** The issue or the pull request that the agent remembers its work under. */
  readonly subject: string
  readonly conversation: unknown
  /** The plan that the conversation is about, or null when nobody wrote one yet. */
  readonly plan: string | null
  readonly words: string
  /** Whether the words of the person can settle the conversation. */
  readonly canDecide: boolean
}

/** @riviere-role command-use-case-result */
export interface AnswerPersonResult {
  readonly text: string
  /** Whether the person decided, so the work can carry on. */
  readonly isDecided: boolean
}

/**
 * Lets the agent that raised something talk about it with the person. It can look things up, but it
 * can't change anything before the person decided. When it fails, the person reads why and the
 * conversation stays open.
 *
 * @riviere-role command-use-case
 */
export class AnswerPerson {
  constructor(
    private readonly runAgent: <Answer>(
      input: RunAgentInput<Answer>,
    ) => Promise<RunAgentResult<Answer>>,
  ) {}

  async execute(input: AnswerPersonInput): Promise<AnswerPersonResult> {
    try {
      return await this.answer(AgentConversation.parse(input.conversation), input)
    } catch (error) {
      return { text: `I couldn't answer. ${messageOf(error)}`, isDecided: false }
    }
  }

  private async answer(
    conversation: AgentConversation,
    input: AnswerPersonInput,
  ): Promise<AnswerPersonResult> {
    const { outcome } = await this.runAgent({
      agentId: conversation.answeredBy(),
      model: input.model,
      thinking: input.thinking,
      subject: input.subject,
      brief: ConversationGuide.singleton().answering(),
      prompt: answerPrompt(conversation, input),
      worktreePath: input.worktreePath,
      access: 'read',
      answerSchema: ANSWER_SCHEMA,
      maxSteps: 200,
      timeBudgetMs: TIME_BUDGET_MS,
    })
    if (outcome.kind === 'waiting') {
      return { text: PersonRequest.parse(outcome.request).text(), isDecided: false }
    }
    const { understood, answer } = outcome.answer
    return { text: answer, isDecided: input.canDecide && understood === 'decision' }
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function answerPrompt(conversation: AgentConversation, input: AnswerPersonInput): string {
  return [
    '<conversation>',
    conversation.text(null),
    '</conversation>',
    '',
    ...(input.plan === null ? [] : ['<plan>', input.plan, '</plan>', '']),
    'The person replies:',
    '<person>',
    input.words,
    '</person>',
    '',
    ...(input.canDecide
      ? []
      : [
          'Only the buttons under the conversation decide this. When the person tells you to carry on or to go on without it, tell them to use the button.',
          '',
        ]),
    'Your response:',
    '- understood: "decision" when the person told you what to do, otherwise "question".',
    '- answer: what you say to the person.',
  ].join('\n')
}
