import {
  parsePlanningQuestion,
  type PlanningQuestion,
} from '@software-factory/planning-published-language'
import { issuePrompt } from './issue-prompt'
import { questionWithDocumentTexts } from './question-documents'
import { acceptedStageDraft, type RepositoryPaths } from './stage-draft-acceptance'
import {
  FOLLOW_UP_QUESTION_COUNT,
  OPENING_QUESTION_COUNT,
  stageDraftPrompt,
  stageFollowUpPrompt,
  stageQuestionPrompt,
} from './stage-prompts'
import type { StageWriting } from './stage-writing'

const OPENING_ROUND = 1
const FOLLOW_UP_ROUND = 2

/**
 * One assistant answering one stage: the questions it asks as the JSON its prompt shapes, and the
 * document it drafts as the markdown the person reads. A draft is the prose itself, so it is handed
 * over as the text it is and never escaped into a field of a JSON answer.
 */
export interface StageAnswering {
  readonly answerQuestions: (prompt: string) => Promise<unknown>
  readonly answerDocument: (prompt: string) => Promise<string>
}

export class UnreadableStageQuestionAnswer extends Error {
  constructor(position: number | null, issues: readonly string[]) {
    super(`The stage's questions could not be read: ${where(position)}${issues.join('; ')}`)
    this.name = 'UnreadableStageQuestionAnswer'
  }
}

function where(position: number | null): string {
  if (position === null) {
    return ''
  }
  return `question ${String(position + 1)}: `
}

export class StageQuestionCountNotFour extends Error {
  constructor(count: number) {
    super(
      `A stage opens on ${String(OPENING_QUESTION_COUNT)} questions, and this answer has ${String(count)}.`,
    )
    this.name = 'StageQuestionCountNotFour'
  }
}

export class StageFollowUpCountNotTwo extends Error {
  constructor(count: number) {
    super(
      `A stage follows up with ${String(FOLLOW_UP_QUESTION_COUNT)} questions, and this answer has ${String(count)}.`,
    )
    this.name = 'StageFollowUpCountNotTwo'
  }
}

/**
 * The model writing one stage's work: the questions it opens on, the follow-ups it asks once it has
 * read the answers, and the draft it writes from them. The model names the round as the round the
 * stage is in when it asks, so nothing about the round model changes when the model writes the
 * questions instead of the script.
 */
export function modelStageWriting(
  answering: StageAnswering,
  repositoryPaths: RepositoryPaths,
): StageWriting {
  return {
    openingQuestions: async (briefing) =>
      openingQuestionsOf(
        await answering.answerQuestions(stageQuestionPrompt(briefing)),
        repositoryPaths,
      ),
    followUpQuestions: async (briefing) =>
      followUpQuestionsOf(
        await answering.answerQuestions(stageFollowUpPrompt(briefing)),
        repositoryPaths,
      ),
    stageDraft: async (briefing) =>
      acceptedStageDraft(
        briefing,
        await answering.answerDocument(stageDraftPrompt(briefing)),
        repositoryPaths,
      ),
    deliverableIssue: async (briefing) => answering.answerDocument(issuePrompt(briefing)),
    commentReplies: (prompt) => answering.answerQuestions(prompt),
  }
}

function openingQuestionsOf(
  answer: unknown,
  repositoryPaths: RepositoryPaths,
): readonly PlanningQuestion[] {
  const questions = readQuestions(answer, OPENING_ROUND, repositoryPaths)
  if (questions.length !== OPENING_QUESTION_COUNT) {
    throw new StageQuestionCountNotFour(questions.length)
  }
  return questions
}

function followUpQuestionsOf(
  answer: unknown,
  repositoryPaths: RepositoryPaths,
): readonly PlanningQuestion[] {
  const questions = readQuestions(answer, FOLLOW_UP_ROUND, repositoryPaths)
  if (questions.length !== FOLLOW_UP_QUESTION_COUNT) {
    throw new StageFollowUpCountNotTwo(questions.length)
  }
  return questions
}

function readQuestions(
  answer: unknown,
  round: number,
  repositoryPaths: RepositoryPaths,
): readonly PlanningQuestion[] {
  return questionsOfAnswer(answer).map((question, position) =>
    questionOf(candidateOfRound(question, round, repositoryPaths), position),
  )
}

function questionOf(candidate: unknown, position: number): PlanningQuestion {
  const parsed = parsePlanningQuestion(candidate)
  if (!parsed.success) {
    throw new UnreadableStageQuestionAnswer(position, parsed.issues)
  }
  return parsed.data
}

function candidateOfRound(
  candidate: unknown,
  round: number,
  repositoryPaths: RepositoryPaths,
): unknown {
  if (!isRecord(candidate)) {
    return candidate
  }
  return { ...questionWithDocumentTexts(candidate, repositoryPaths), round }
}

function questionsOfAnswer(answer: unknown): readonly unknown[] {
  if (!isRecord(answer)) {
    throw new UnreadableStageQuestionAnswer(null, ['The answer is not a JSON object.'])
  }
  const questions = answer['questions']
  if (!Array.isArray(questions)) {
    throw new UnreadableStageQuestionAnswer(null, ['The answer carries no list of questions.'])
  }
  return questions
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
