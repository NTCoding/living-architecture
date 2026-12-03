import { parseDeliveryMilestones } from '@software-factory/issue-tracking-domain-model'
import {
  parsePlanningQuestion,
  type AnsweredPlanningQuestion,
  type PlanningQuestion,
  type PlanningStage,
} from '@software-factory/planning-published-language'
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

export interface StageQuestionAnswering {
  readonly answer: (prompt: string) => Promise<unknown>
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
 * The plan the model wrote is not the shape the milestone parser reads, so no milestone of it would
 * become a ticket. The reply is carried whole, so the run reports what the model actually said
 * instead of a plan quietly reshaped into something the parser accepts.
 */
export class UnreadableStageDeliveryPlan extends Error {
  constructor(reply: string) {
    super(
      `The delivery plan the model wrote is not one the milestone parser reads, so no milestone would become a ticket. Its reply was:\n\n${reply}`,
    )
    this.name = 'UnreadableStageDeliveryPlan'
  }
}

/**
 * The draft the model wrote does not carry a readable structure (for instance a document title or
 * section headings), so it cannot replace the stage's artefact.
 */
export class UnreadableStageDraft extends Error {
  constructor(stage: PlanningStage, reply: string) {
    super(`The draft the model wrote for ${stage} could not be read. Its reply was:\n\n${reply}`)
    this.name = 'UnreadableStageDraft'
  }
}

/**
 * The draft the model wrote is the person's answers under their own questions rather than a
 * document: every section it has is one of the questions the person was asked. This is the shape the
 * stage exists to replace, so it is refused instead of written back to the person.
 */
export class StageDraftIsTheAnswers extends Error {
  constructor(stage: PlanningStage, draft: string) {
    super(
      `The draft the model wrote for ${stage} is the questions the person was asked with text under them, not a document. Its reply was:\n\n${draft}`,
    )
    this.name = 'StageDraftIsTheAnswers'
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
export function modelStageWriting(answering: StageQuestionAnswering): StageWriting {
  return {
    openingQuestions: async (briefing) =>
      openingQuestionsOf(await answering.answer(stageQuestionPrompt(briefing))),
    followUpQuestions: async (briefing) =>
      followUpQuestionsOf(await answering.answer(stageFollowUpPrompt(briefing))),
    stageDraft: async (briefing) =>
      stageDraftOf(briefing, await answering.answer(stageDraftPrompt(briefing))),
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
      '  - <what the person said has to be true, in their words>',
      '',
      'Rules:',
      '- One `### M<n>` heading per milestone the person named, numbered from M1 in the order they should land. If they named two, the plan has two.',
      '- One `#### D<n>.<m>` heading per deliverable under its milestone, numbered from 1 inside that milestone.',
      '- Every acceptance line is what the person said has to be true, in their words, not a criterion you invented.',
      '- Name nothing the answers do not name.',
      '- Do not add a line like "Written from your N answers."',
      '',
      'Answer with JSON only, in the shape {"draft":"<that markdown, with a \\n between lines>"}.',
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
    '- Invent no fact or commitment the approved documents or the answers do not support.',
    '- Do not open with a line about the interview, such as "Written from your 4 answers."',
    '',
    'Answer with JSON only, in the shape {"draft":"<that markdown, with a \\n between lines>"}.',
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

function hasSectionHeading(markdown: string): boolean {
  return markdown
    .split('\n')
    .some((line) => line.startsWith('## ') && line.slice(3).trim().length > 0)
}

const SECTION_HEADING = /^#{2,6}\s+/u
const QUESTION_LABEL = /^(?:q|question)[\s\d]*[:.)\u2014\u2013-]\s*/iu
const WHITESPACE = /\s+/gu
const ENDING_PUNCTUATION = '.,;:!?'

function sectionHeadingsOf(markdown: string): readonly string[] {
  return markdown.split('\n').flatMap((line) => {
    const heading = line.trim()
    return SECTION_HEADING.test(heading) ? [heading.replace(SECTION_HEADING, '')] : []
  })
}

function withoutEndingPunctuation(text: string): string {
  const characters = [...text]
  const lastKept = characters.findLastIndex((character) => !ENDING_PUNCTUATION.includes(character))
  return characters.slice(0, lastKept + 1).join('')
}

/**
 * A question and a heading about the same question read the same once the label a model adds to a
 * question (`Q1:`, `Question 1 —`) and the punctuation a sentence ends on are taken off.
 */
function wordingOf(text: string): string {
  return withoutEndingPunctuation(text.replace(QUESTION_LABEL, '').trim())
    .replaceAll(WHITESPACE, ' ')
    .trim()
    .toLowerCase()
}

/**
 * The shape the person rejected: the answers arranged under the questions they were asked. Every
 * section heading of the draft is a question the person was sent, so the draft carries nothing the
 * agent decided. The questions are known exactly, which is why this refuses only when every heading
 * is one of them.
 */
function isAnswersUnderTheirQuestions(
  draft: string,
  answeredQuestions: readonly AnsweredPlanningQuestion[],
): boolean {
  const questions = answeredQuestions.map((answer) => wordingOf(answer.question))
  return sectionHeadingsOf(draft)
    .map(wordingOf)
    .every((heading) => questions.includes(heading))
}

function stageDraftOf(briefing: StageDraftBriefing, answer: unknown): string {
  const draft = draftMarkdownOf(briefing.stage, answer)
  if (briefing.stage === 'delivery-planning') {
    const milestones = parseDeliveryMilestones({
      deliveryMarkdown: draft,
      tickets: [],
      changeRequests: [],
    })
    const deliverableCount = milestones.reduce(
      (total, milestone) => total + milestone.deliverables.length,
      0,
    )
    if (milestones.length === 0 || deliverableCount === 0) {
      throw new UnreadableStageDeliveryPlan(draft)
    }
    return draft
  }
  if (draft.trim().length === 0 || !hasSectionHeading(draft)) {
    throw new UnreadableStageDraft(briefing.stage, draft)
  }
  if (isAnswersUnderTheirQuestions(draft, briefing.answeredQuestions)) {
    throw new StageDraftIsTheAnswers(briefing.stage, draft)
  }
  return draft
}

function draftMarkdownOf(stage: PlanningStage, answer: unknown): string {
  if (!isRecord(answer) || typeof answer['draft'] !== 'string') {
    const raw = JSON.stringify(answer)
    if (stage === 'delivery-planning') {
      throw new UnreadableStageDeliveryPlan(raw)
    }
    throw new UnreadableStageDraft(stage, raw)
  }
  return answer['draft']
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
