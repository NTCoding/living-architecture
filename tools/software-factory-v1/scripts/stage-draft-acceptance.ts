import { existsSync } from 'node:fs'
import path from 'node:path'
import { parseDeliveryMilestones } from '@software-factory/issue-tracking-domain-model'
import type { MilestoneTicketGroup } from '@software-factory/issue-tracking-published-language'
import type {
  AnsweredPlanningQuestion,
  PlanningStage,
} from '@software-factory/planning-published-language'
import type { StageDraftBriefing } from './stage-writing'

/**
 * The paths the repository the run reads holds. A draft is refused when it cites one of them that
 * is not there, so a planning document never points the person at a record nobody created.
 * @riviere-role main
 */
export interface RepositoryPaths {
  readonly pathExists: (repositoryPath: string) => boolean
}

/** @riviere-role main */
export interface CitedRepositoryPath {
  readonly path: string
  readonly line: string
}

/** @riviere-role main */
export interface DeliverableAcceptanceLine {
  readonly deliverable: string
  readonly line: string
}

/**
 * The draft the model wrote names a file, a directory or a record the repository does not have, so
 * the person reading it would be sent to something nobody created. The line is quoted, because the
 * model has to be told which sentence to write again without the citation.
 */
export class StageDraftCitesMissingPath extends Error {
  constructor(stage: PlanningStage, cited: CitedRepositoryPath) {
    super(
      [
        `The ${stage} draft names a repository path that does not exist: ${cited.path}`,
        'A document may name a decision the person made, but never a file, directory or record nobody created.',
        `The line reads: ${cited.line.trim()}`,
      ].join('\n'),
    )
    this.name = 'StageDraftCitesMissingPath'
  }
}

/**
 * A delivery plan's acceptance line is the person's own sentence rather than a condition, so
 * nobody could check whether the deliverable is done. The deliverable and the line are named,
 * because the model has to rewrite that one line as a condition.
 */
export class StageAcceptanceLineIsFirstPerson extends Error {
  constructor(acceptance: DeliverableAcceptanceLine) {
    super(
      `The acceptance line for deliverable ${acceptance.deliverable} in the delivery plan is the person's own sentence rather than a condition someone could check: "${acceptance.line}". An acceptance line states what is true once the deliverable is done, in the third person or the imperative.`,
    )
    this.name = 'StageAcceptanceLineIsFirstPerson'
  }
}

/**
 * The parts of a delivery plan the person would read back as their own answer.
 * @riviere-role main
 */
export type PlanPart = 'milestone title' | 'acceptance line'

/**
 * A part of the delivery plan that carries the person's own answer: which part of the plan it is, the
 * words the plan puts there, and the answer those words repeat.
 * @riviere-role main
 */
export interface AnswerCopiedIntoThePlan {
  readonly part: PlanPart
  readonly text: string
  readonly answer: string
}

/**
 * The plan the model wrote carries the person's answers rather than a plan: a milestone title, or an
 * acceptance line, is one of their answers word for word. The person reading it would read their
 * interview back, so the part and the answer it repeats are named, because the model has to write
 * that one part in its own words.
 */
export class StageDeliveryPlanIsTheAnswers extends Error {
  constructor(copied: AnswerCopiedIntoThePlan) {
    super(
      `The ${copied.part} "${copied.text}" in the delivery plan is one of the person's own answers, "${copied.answer}", word for word. The person reading it would read their interview back rather than a plan, so every milestone title names what the milestone gets done and every acceptance line states a condition someone could check, in the agent's own words.`,
    )
    this.name = 'StageDeliveryPlanIsTheAnswers'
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
 * document: one of its sections is headed with a question the person was asked. This is the shape
 * the stage exists to replace, so it is refused instead of written back to the person.
 */
export class StageDraftIsTheAnswers extends Error {
  constructor(stage: PlanningStage, draft: string) {
    super(
      `The draft the model wrote for ${stage} is the questions the person was asked with text under them, not a document. Its reply was:\n\n${draft}`,
    )
    this.name = 'StageDraftIsTheAnswers'
  }
}

/**
 * The paths a draft may name, read from the repository the run works in. A repository path means
 * one inside that directory, so a draft that cites it is read from the same place a person would
 * look for the record.
 * @riviere-role main
 */
export function repositoryPathsUnder(repositoryRoot: string): RepositoryPaths {
  return {
    pathExists: (repositoryPath) => existsSync(path.resolve(repositoryRoot, repositoryPath)),
  }
}

/**
 * The draft a stage may keep: the shape that stage's document has, and nothing in it the run cannot
 * stand behind. Both refusals here are about what a reader would believe. A cited path the
 * repository does not hold sends that reader to a record nobody created, and an acceptance line in
 * the person's own voice is a wish rather than a condition, so neither can be approved as done.
 * @riviere-role main
 */
export function acceptedStageDraft(
  briefing: StageDraftBriefing,
  draft: string,
  repositoryPaths: RepositoryPaths,
): string {
  const accepted =
    briefing.stage === 'delivery-planning'
      ? acceptedDeliveryPlan(briefing, draft)
      : acceptedProseDraft(briefing, draft)
  refuseCitedPathTheRepositoryDoesNotHave(briefing.stage, accepted, repositoryPaths)
  return accepted
}

function acceptedDeliveryPlan(briefing: StageDraftBriefing, draft: string): string {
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
  const firstPersonAcceptance = firstPersonAcceptanceLineIn(draft)
  if (firstPersonAcceptance !== undefined) {
    throw new StageAcceptanceLineIsFirstPerson(firstPersonAcceptance)
  }
  const copiedAnswer = copiedAnswerInPlan(draft, milestones, briefing.answeredQuestions)
  if (copiedAnswer !== undefined) {
    throw new StageDeliveryPlanIsTheAnswers(copiedAnswer)
  }
  return draft
}

function acceptedProseDraft(briefing: StageDraftBriefing, draft: string): string {
  if (draft.trim().length === 0 || !hasSectionHeading(draft)) {
    throw new UnreadableStageDraft(briefing.stage, draft)
  }
  if (isAnswersUnderTheirQuestions(draft, briefing.answeredQuestions)) {
    throw new StageDraftIsTheAnswers(briefing.stage, draft)
  }
  return draft
}

function refuseCitedPathTheRepositoryDoesNotHave(
  stage: PlanningStage,
  draft: string,
  repositoryPaths: RepositoryPaths,
): void {
  const missingCitedPath = missingCitedPathIn(draft, repositoryPaths)
  if (missingCitedPath === undefined) {
    return
  }
  throw new StageDraftCitesMissingPath(stage, missingCitedPath)
}

const CODE_SPAN = /`([^`\n]+)`/gu
const BARE_PATH = /(?<![\w./:%$@-])[A-Za-z0-9][\w.-]*(?:\/[A-Za-z0-9][\w.-]*)+\/?/gu
const SPAN_WITH_WHITESPACE = /\s/u
const TRAILING_SLASH = /\/$/u
const FILE_EXTENSION = /\.[A-Za-z0-9]+$/u
const SECOND_SLASH = /\/.*\//u

/**
 * The first path a draft cites that the repository does not hold. A span the model put in
 * backticks and gave a slash is a citation whatever it reads like. A bare word is only a citation
 * when it has the shape of a path (a trailing slash, a file extension, or more than one slash),
 * because prose is full of slashes that name nothing: "and/or", "24/7".
 * @riviere-role main
 */
export function missingCitedPathIn(
  markdown: string,
  repositoryPaths: RepositoryPaths,
): CitedRepositoryPath | undefined {
  return citedRepositoryPathsIn(markdown).find((cited) => !repositoryPaths.pathExists(cited.path))
}

function citedRepositoryPathsIn(markdown: string): readonly CitedRepositoryPath[] {
  return markdown
    .split('\n')
    .flatMap((line) => citedPathsOn(line).map((repositoryPath) => ({ path: repositoryPath, line })))
}

function citedPathsOn(line: string): readonly string[] {
  return [...new Set([...codeSpanPathsOn(line), ...barePathsOn(line)])]
}

function codeSpanPathsOn(line: string): readonly string[] {
  return [...line.matchAll(CODE_SPAN)].flatMap((match) => {
    const span = String(match[1]).trim()
    return span.includes('/') && !SPAN_WITH_WHITESPACE.test(span) ? [span] : []
  })
}

function barePathsOn(line: string): readonly string[] {
  return [...line.matchAll(BARE_PATH)].map((match) => String(match[0])).filter(namesARepositoryPath)
}

function namesARepositoryPath(token: string): boolean {
  return TRAILING_SLASH.test(token) || FILE_EXTENSION.test(token) || SECOND_SLASH.test(token)
}

const DELIVERABLE_HEADING = /^#### (D\d+\.\d+)[:·-] (.+)$/u
const SECTION_HEADING = /^#{1,6} /u
const ACCEPTANCE_LABEL = /^[-*]\s*acceptance criteria:?$/iu
const BULLET_PREFIX = /^[-*]\s+/u
const WORD_BREAK = /[^\p{L}]+/u
const FIRST_PERSON_WORDS = ['i', 'we', 'us', 'my', 'our']

interface DeliverableSection {
  readonly deliverable: string
  readonly acceptanceLines: readonly string[]
}

/**
 * The first acceptance line of a delivery plan written in the person's own voice. An acceptance
 * line is what the check reads once the deliverable is done, so "Do not plan on two of us every
 * morning" is refused and "Two people are not planned for every morning" is kept.
 * @riviere-role main
 */
export function firstPersonAcceptanceLineIn(
  deliveryPlan: string,
): DeliverableAcceptanceLine | undefined {
  return deliverableSectionsIn(deliveryPlan)
    .flatMap((section) =>
      section.acceptanceLines.map((line) => ({ deliverable: section.deliverable, line })),
    )
    .find((acceptance) => isFirstPerson(acceptance.line))
}

function isFirstPerson(acceptanceLine: string): boolean {
  const spokenWords = acceptanceLine.toLowerCase().split(WORD_BREAK)
  return spokenWords.some((spokenWord) => FIRST_PERSON_WORDS.includes(spokenWord))
}

function deliverableSectionsIn(deliveryPlan: string): readonly DeliverableSection[] {
  const lines = deliveryPlan.split('\n')
  const headingPositions = lines.flatMap((line, position) =>
    SECTION_HEADING.test(line) ? [position] : [],
  )
  return lines.flatMap((line, position) => {
    const deliverable = describedDeliverableIn(line)
    if (deliverable === undefined) {
      return []
    }
    const nextHeadingPosition =
      headingPositions.find((candidate) => candidate > position) ?? lines.length
    return [
      {
        deliverable,
        acceptanceLines: acceptanceLinesIn(lines.slice(position + 1, nextHeadingPosition)),
      },
    ]
  })
}

function describedDeliverableIn(line: string): string | undefined {
  const match = DELIVERABLE_HEADING.exec(line.trim())
  return match === null ? undefined : `${String(match[1])}: ${String(match[2]).trim()}`
}

function acceptanceLinesIn(sectionLines: readonly string[]): readonly string[] {
  const labelPosition = sectionLines.findIndex((line) => ACCEPTANCE_LABEL.test(line.trim()))
  if (labelPosition === -1) {
    return []
  }
  return bulletLinesIn(sectionLines.slice(labelPosition + 1))
}

function bulletLinesIn(lines: readonly string[]): readonly string[] {
  const firstLineThatIsNotABullet = lines.findIndex((line) => !BULLET_PREFIX.test(line.trim()))
  const bullets =
    firstLineThatIsNotABullet === -1 ? lines : lines.slice(0, firstLineThatIsNotABullet)
  return bullets.map((line) => line.trim().replace(BULLET_PREFIX, ''))
}

interface PlanPartInDraft {
  readonly part: PlanPart
  readonly text: string
}

/**
 * The part of the plan the person would read back as their own answer: the part carries one of their
 * answers word for word. The first such part is refused, because a plan built from the answers is
 * the interview the stage exists to replace.
 */
function copiedAnswerInPlan(
  draft: string,
  milestones: readonly MilestoneTicketGroup[],
  answeredQuestions: readonly AnsweredPlanningQuestion[],
): AnswerCopiedIntoThePlan | undefined {
  return planPartsIn(draft, milestones)
    .flatMap((planPart) => {
      const answer = repeatedAnswerIn(planPart.text, answeredQuestions)
      return answer === undefined ? [] : [{ ...planPart, answer }]
    })
    .at(0)
}

function planPartsIn(
  draft: string,
  milestones: readonly MilestoneTicketGroup[],
): readonly PlanPartInDraft[] {
  const milestoneTitles = milestones.map(
    (milestone): PlanPartInDraft => ({ part: 'milestone title', text: milestone.title }),
  )
  const acceptanceLines = deliverableSectionsIn(draft).flatMap((section) =>
    section.acceptanceLines.map(
      (line): PlanPartInDraft => ({ part: 'acceptance line', text: line }),
    ),
  )
  return [...milestoneTitles, ...acceptanceLines]
}

/**
 * The person's answer a part of the plan repeats word for word, if any. Whitespace and the
 * punctuation a sentence ends on do not change what was said, so an answer copied into a title or an
 * acceptance line reads as the same words. A title that names a thing the answer mentions is a plan;
 * a part that carries the answer itself is the interview arriving in the plan.
 */
function repeatedAnswerIn(
  planPart: string,
  answeredQuestions: readonly AnsweredPlanningQuestion[],
): string | undefined {
  const readPart = wordingOf(planPart)
  return answeredQuestions
    .map((answeredQuestion) => answeredQuestion.answer)
    .find((answer) => wordingOf(answer) === readPart)
}

function hasSectionHeading(markdown: string): boolean {
  return markdown
    .split('\n')
    .some((line) => line.startsWith('## ') && line.slice(3).trim().length > 0)
}

const SUBHEADING = /^#{2,6}\s+/u
const QUESTION_LABEL = /^(?:q|question)[\s\d]*[:.)\u2014\u2013-]\s*/iu
const WHITESPACE = /\s+/gu
const ENDING_PUNCTUATION = '.,;:!?'

function sectionHeadingsOf(markdown: string): readonly string[] {
  return markdown.split('\n').flatMap((line) => {
    const heading = line.trim()
    return SUBHEADING.test(heading) ? [heading.replace(SUBHEADING, '')] : []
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
 * The shape the person rejected: the answers arranged under the questions they were asked. A
 * document the agent wrote names its own sections, after what each one decides, so a heading that
 * repeats a question the person was asked exists only to hold the answer to it. One such heading is
 * enough to refuse the draft, because the person would then read their own interview back.
 */
function isAnswersUnderTheirQuestions(
  draft: string,
  answeredQuestions: readonly AnsweredPlanningQuestion[],
): boolean {
  const questions = answeredQuestions.map((answer) => wordingOf(answer.question))
  return sectionHeadingsOf(draft)
    .map(wordingOf)
    .some((heading) => questions.includes(heading))
}
