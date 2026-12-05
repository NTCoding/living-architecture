import {
  parsePlanningQuestion,
  type AnsweredPlanningQuestion,
  type PlanningQuestion,
  type PlanningStage,
} from '@software-factory/planning-published-language'
import { acceptedStageDraft, type RepositoryPaths } from './stage-draft-acceptance'
import type {
  ApprovedArtefact,
  StageContext,
  StageDraftBriefing,
  StageFollowUpBriefing,
  StageQuestionBriefing,
  StageWriting,
} from './stage-writing'

const OPENING_ROUND = 1
const OPENING_QUESTION_COUNT = 4
const FOLLOW_UP_ROUND = 2
const FOLLOW_UP_QUESTION_COUNT = 2
const MAXIMUM_ARTEFACT_CHARACTERS = 12_000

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

export class StageWithoutObjectives extends Error {
  constructor(stage: PlanningStage) {
    super(
      `No objectives were given for ${stage}, so the model has nothing to write questions from.`,
    )
    this.name = 'StageWithoutObjectives'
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
      openingQuestionsOf(await answering.answerQuestions(stageQuestionPrompt(briefing))),
    followUpQuestions: async (briefing) =>
      followUpQuestionsOf(await answering.answerQuestions(stageFollowUpPrompt(briefing))),
    stageDraft: async (briefing) =>
      acceptedStageDraft(
        briefing,
        await answering.answerDocument(stageDraftPrompt(briefing)),
        repositoryPaths,
      ),
  }
}

export function stageQuestionPrompt(briefing: StageQuestionBriefing): string {
  return [
    stageOpening(briefing),
    ...approvedArtefactsSection(briefing.approvedArtefacts),
    ...beforeStage(briefing.firstAttempt),
    stageInstruction(briefing),
    ...approvalChecksSection(briefing.approvalChecks),
    `Write the ${String(OPENING_QUESTION_COUNT)} questions this stage opens on, for this epic.`,
    'Ask only what this person can tell you and no document can: no question whose answer is already written above.',
    'Ask in the words the person used. Do not name the stage, a field, a section or an artefact.',
    'Give each question a short kebab-case id, and say in why the sentence the answer becomes in the document this stage produces.',
    '',
    questionsShape(OPENING_QUESTION_COUNT),
  ].join('\n')
}

export function stageFollowUpPrompt(briefing: StageFollowUpBriefing): string {
  return [
    stageOpening(briefing),
    ...approvedArtefactsSection(briefing.approvedArtefacts),
    stageInstruction(briefing),
    ...approvalChecksSection(briefing.approvalChecks),
    ...answersSection(briefing.answeredQuestions),
    `Write the ${String(FOLLOW_UP_QUESTION_COUNT)} questions you still need answered before you can write the draft.`,
    'Each question quotes the answer it came from, in the words that person wrote, and asks about that answer and nothing else.',
    'Do not ask again what an answer above already says.',
    'Ask in the words the person used. Do not name the stage, a field, a section or an artefact.',
    'Give each question a short kebab-case id, and say in why the sentence the answer becomes in the document this stage produces.',
    '',
    questionsShape(FOLLOW_UP_QUESTION_COUNT),
  ].join('\n')
}

export function stageDraftPrompt(briefing: StageDraftBriefing): string {
  const shared = [
    stageOpening(briefing),
    ...approvedArtefactsSection(briefing.approvedArtefacts),
    stageInstruction(briefing),
    ...approvalChecksSection(briefing.approvalChecks),
    ...answersSection(briefing.answeredQuestions),
  ]
  if (briefing.stage === 'delivery-planning') {
    return [
      ...shared,
      'Write the delivery plan this stage produces, from those answers and nothing else.',
      '',
      'Shape it exactly like this, because the plan is read by a parser that reads these headings and no others:',
      '',
      '# <the epic title, as written above>',
      '',
      '## Milestones and deliverables',
      '',
      '### M1: <the name of the first milestone the person asked for>',
      '',
      '#### D1.1: <one deliverable that gets that milestone to its end>',
      '',
      '- Acceptance criteria:',
      '  - <a condition that is true once this deliverable is done, in the third person or the imperative>',
      '',
      'Rules:',
      '- One `### M<n>` heading per milestone the person named, numbered from M1 in the order they should land. If they named two, the plan has two.',
      '- One `#### D<n>.<m>` heading per deliverable under its milestone, numbered from 1 inside that milestone.',
      '- Every acceptance line states a condition someone could check once the deliverable is done, in the third person or the imperative: "Two people are not planned for every morning", never "Do not plan on two of us every morning". An answer is evidence you turn into that condition, so no acceptance line carries "I", "we", "my", "our" or "us".',
      noInventedRecordRule(),
      '- Name nothing the answers do not name.',
      '- Do not add a line like "Written from your N answers."',
      '',
      documentAnswerRule(),
    ].join('\n')
  }
  return [
    ...shared,
    `Write the ${briefing.stage} planning document for this epic: the document this stage exists to produce, for a reader who was not in the interview.`,
    '',
    'Shape the document with markdown headings:',
    '',
    '# <the epic title, as written above>',
    '',
    '## <a section named after what it decides>',
    '',
    '<prose, lists or tables that state the decision and the reasoning behind it>',
    '',
    'Rules:',
    '- Organise the document by subject: name each section after what it settles. Never make a question above a heading, in its own words or in yours, and never write a "Q1", "Question 1" or "A:" label.',
    '- Write the document in your own words. An answer is evidence you fold into a sentence with its reason and its consequence; it is never a section body copied out as the person typed it.',
    noInventedRecordRule(),
    '- Invent no fact or commitment the approved documents or the answers do not support.',
    '- Do not open with a line about the interview, such as "Written from your 4 answers."',
    '',
    documentAnswerRule(),
  ].join('\n')
}

function stageOpening(briefing: StageContext): string {
  return [
    `You are the planning agent for one epic, and the epic has reached ${briefing.stage}.`,
    '',
    'The epic, as the person wrote it:',
    `Title: ${briefing.epicTitle}`,
    `Summary: ${briefing.epicSummary}`,
    '',
  ].join('\n')
}

function stageInstruction(briefing: StageContext): string {
  return [
    "The stage's own instruction. Its objectives decide the questions and the plan, because they are what the interview has to satisfy before the stage's document can be approved:",
    '',
    requiredObjectives(briefing),
    '',
  ].join('\n')
}

function questionsShape(questionCount: number): string {
  return `Answer with JSON only, in the shape {"questions":[{"id":"...","question":"...","why":"..."}]}, with exactly ${String(questionCount)} questions.`
}

/**
 * A draft may point at a decision the person made, but a record is a thing the run has either
 * created or not: the check at acceptance refuses a draft whose cited path is not there, so the
 * model is told the same rule the run enforces.
 */
function noInventedRecordRule(): string {
  return '- Name no record nobody created: no "recorded at `…`", no "see the file", no "in `…`", and no repository path that does not already exist. A document may point at a decision the person made; it may never cite a file, a directory or a record that is not there.'
}

/**
 * A draft is the document a person reads, so the answer is that document and not a field carrying it:
 * escaped into a JSON answer, every line break is two characters and nothing that reads prose reads it.
 */
function documentAnswerRule(): string {
  return 'Answer with the document itself, as markdown: no JSON around it, no code fence, and no sentence before or after it.'
}

function answersSection(answers: readonly AnsweredPlanningQuestion[]): readonly string[] {
  return [
    'The answers the person has sent you, in the order you asked:',
    '',
    ...answeredQuestionLines(answers),
  ]
}

function answeredQuestionLines(answers: readonly AnsweredPlanningQuestion[]): readonly string[] {
  return answers.flatMap((answer) => [`Q: ${answer.question}`, `A: ${answer.answer}`, ''])
}

function approvedArtefactsSection(artefacts: readonly ApprovedArtefact[]): readonly string[] {
  if (artefacts.length === 0) {
    return []
  }
  return [
    'The documents approved before this stage, in the order they were approved:',
    '',
    ...artefacts.flatMap(artefactLines),
  ]
}

function artefactLines(artefact: ApprovedArtefact): readonly string[] {
  const carried = carriedMarkdown(artefact.markdown)
  return [
    `### ${artefact.documentType}`,
    '',
    carried.text,
    ...leftOutLine(carried.leftOutCharacters),
    '',
  ]
}

function leftOutLine(leftOutCharacters: number): readonly string[] {
  if (leftOutCharacters === 0) {
    return []
  }
  return [
    `[This document continues for ${String(leftOutCharacters)} characters that the interview leaves out, because it carries ${String(MAXIMUM_ARTEFACT_CHARACTERS)} of each document.]`,
  ]
}

function carriedMarkdown(markdown: string): {
  readonly text: string
  readonly leftOutCharacters: number
} {
  if (markdown.length <= MAXIMUM_ARTEFACT_CHARACTERS) {
    return { text: markdown, leftOutCharacters: 0 }
  }
  return {
    text: markdown.slice(0, MAXIMUM_ARTEFACT_CHARACTERS),
    leftOutCharacters: markdown.length - MAXIMUM_ARTEFACT_CHARACTERS,
  }
}

function approvalChecksSection(checks: string | undefined): readonly string[] {
  if (checks === undefined) {
    return []
  }
  return [
    'The approval checks the person will apply to the document this stage writes. They decide nothing about which questions you ask, but keep them in view, so an answer that cannot survive them is challenged now:',
    '',
    checks,
    '',
  ]
}

function requiredObjectives(briefing: StageContext): string {
  if (briefing.objectives === undefined) {
    throw new StageWithoutObjectives(briefing.stage)
  }
  return briefing.objectives
}

function beforeStage(firstAttempt: StageQuestionBriefing['firstAttempt']): readonly string[] {
  if (firstAttempt === undefined) {
    return []
  }
  return [
    'Your own first attempt at this stage, written before you asked anything:',
    firstAttempt.title,
    ...firstAttempt.lines,
    '',
  ]
}

function openingQuestionsOf(answer: unknown): readonly PlanningQuestion[] {
  const questions = readQuestions(answer, OPENING_ROUND)
  if (questions.length !== OPENING_QUESTION_COUNT) {
    throw new StageQuestionCountNotFour(questions.length)
  }
  return questions
}

function followUpQuestionsOf(answer: unknown): readonly PlanningQuestion[] {
  const questions = readQuestions(answer, FOLLOW_UP_ROUND)
  if (questions.length !== FOLLOW_UP_QUESTION_COUNT) {
    throw new StageFollowUpCountNotTwo(questions.length)
  }
  return questions
}

function readQuestions(answer: unknown, round: number): readonly PlanningQuestion[] {
  return questionsOfAnswer(answer).map((question, position) =>
    questionOf(question, position, round),
  )
}

function questionOf(candidate: unknown, position: number, round: number): PlanningQuestion {
  const parsed = parsePlanningQuestion(candidateOfRound(candidate, round))
  if (!parsed.success) {
    throw new UnreadableStageQuestionAnswer(position, parsed.issues)
  }
  return parsed.data
}

function candidateOfRound(candidate: unknown, round: number): unknown {
  if (!isRecord(candidate)) {
    return candidate
  }
  return { ...candidate, round }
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
