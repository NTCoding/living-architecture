import type {
  AnsweredPlanningQuestion,
  PlanningStage,
} from '@software-factory/planning-published-language'
import { approvedDocumentLines, rulesLines } from './planning-prompt-lines'
import { plansNewFiles } from './stage-draft-acceptance'
import type { StageContext, StageDraftBriefing, StageFollowUpBriefing } from './stage-writing'

/** @riviere-role main */
export const OPENING_QUESTION_COUNT = 4
/** @riviere-role main */
export const FOLLOW_UP_QUESTION_COUNT = 2

/** @riviere-role cli-error */
export class StageWithoutRules extends Error {
  constructor(stage: PlanningStage) {
    super(`There is no stage file for ${stage}, so the agent has no rules to work from.`)
    this.name = 'StageWithoutRules'
  }
}

/**
 * What the agent writes the opening round of a stage from.
 * @riviere-role main
 */
export function stageQuestionPrompt(briefing: StageContext): string {
  return [
    ...contextLines(briefing),
    ...interviewRulesLines(briefing),
    `Write the ${String(OPENING_QUESTION_COUNT)} questions this stage opens on, for this epic.`,
    'Together they cover "What the questions must find out" in the stage file.',
    ...questionAnswerLines(OPENING_QUESTION_COUNT),
  ].join('\n')
}

/**
 * What the agent writes the follow-up round of a stage from.
 * @riviere-role main
 */
export function stageFollowUpPrompt(briefing: StageFollowUpBriefing): string {
  return [
    ...contextLines(briefing),
    ...interviewRulesLines(briefing),
    ...answerLines(briefing.answeredQuestions),
    `Write the ${String(FOLLOW_UP_QUESTION_COUNT)} questions you still need answered before you can write the draft.`,
    'The stage file says what the follow-ups are for, and what you have to do before you write them.',
    'Each question quotes the answer it is about, in the exact words of the person.',
    ...questionAnswerLines(FOLLOW_UP_QUESTION_COUNT),
  ].join('\n')
}

/**
 * What the agent writes the document of a stage from.
 * @riviere-role main
 */
export function stageDraftPrompt(briefing: StageDraftBriefing): string {
  return [
    ...contextLines(briefing),
    ...answerLines(briefing.answeredQuestions),
    `Write the ${briefing.stage} document for this epic, for a reader who was not in the interview.`,
    'Give it the structure under "The document" in the stage file. Then compare your draft with "Check your draft", and correct it before you answer.',
    '',
    'These rules apply to every document:',
    '- The first line is "# " followed by the title of the epic, as written above.',
    '- Each section heading describes its subject. Never use a question from the interview as a heading, and never write a label such as "Q1", "Question 1" or "A:".',
    '- Write the document in your own words. An answer is evidence for a sentence with a reason and a consequence. Never copy an answer as the text of a section.',
    '- Only write what the approved documents, the answers or a source that the stage allows can support.',
    '- Never write a sentence about the interview, such as "Written from your 4 answers."',
    pathRuleOf(briefing.stage),
    '',
    'Answer with the document itself, as markdown: no JSON around it, no code fence, and no sentence before or after it.',
  ].join('\n')
}

function contextLines(briefing: StageContext): readonly string[] {
  return [
    `You are the planning agent for one epic, and the epic has reached ${briefing.stage}.`,
    '',
    'The epic, as the person wrote it:',
    `Title: ${briefing.epicTitle}`,
    `Summary: ${briefing.epicSummary}`,
    '',
    ...approvedLines(briefing),
    ...rulesLines('The rules for every stage:', briefing.sharedRules),
    ...rulesLines(`The stage file, with the rules for ${briefing.stage}:`, stageRules(briefing)),
  ]
}

function approvedLines(briefing: StageContext): readonly string[] {
  return briefing.approvedArtefacts.length === 0
    ? []
    : [
        'The documents approved before this stage, in the order they were approved:',
        '',
        ...approvedDocumentLines(briefing.approvedArtefacts, briefing.paths),
      ]
}

function stageRules(briefing: StageContext): string {
  if (briefing.stageRules === undefined) {
    throw new StageWithoutRules(briefing.stage)
  }
  return briefing.stageRules
}

function interviewRulesLines(briefing: StageContext): readonly string[] {
  return rulesLines('The rules for writing questions:', briefing.interviewRules)
}

function answerLines(answers: readonly AnsweredPlanningQuestion[]): readonly string[] {
  return [
    'The answers the person has sent you, in the order you asked:',
    '',
    ...answers.flatMap((answer) => [`Q: ${answer.question}`, `A: ${answer.answer}`, '']),
  ]
}

function questionAnswerLines(questionCount: number): readonly string[] {
  return [
    'Give each question a short kebab-case id of its own.',
    '',
    `Answer with JSON only, in the shape {"questions":[{"id":"...","question":"...","why":"..."}]}, with exactly ${String(questionCount)} questions.`,
    'When the person has to read something before they can answer, add "documents":[{"title":"...","path":"..."}] to that question. Each path is a Markdown file in this repository. The page opens its text next to the question.',
  ]
}

/**
 * The rule about file paths the factory checks a document with, so the agent knows it before it
 * writes: a document about the product can't mention a file nobody created, and a document about the
 * work can.
 */
function pathRuleOf(stage: PlanningStage): string {
  return plansNewFiles(stage)
    ? '- When you mention a file that does not exist yet, say that it is new, so that nobody looks for it.'
    : '- Only mention a file or a folder that exists in this repository, because the factory refuses the document otherwise. It also reads words in backticks with a slash as a path, so write a package, an "owner/repository" or a URL without backticks. Start every URL with https://.'
}
