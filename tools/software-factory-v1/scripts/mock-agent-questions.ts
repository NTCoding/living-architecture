import type {
  AgentFirstAttempt,
  PlanningQuestion,
  PlanningStage,
} from '@software-factory/planning-published-language'
import { stageQuestionScript } from './mock-agent-question-scripts'

const MAX_QUOTED_ANSWER_LENGTH = 120
const MAX_QUOTED_PHRASE_LENGTH = 56
const FOLLOW_UP_ROUND = 2
const SECTION_HEADING = /^##[ \t]+/
// A quote is shortened so that it stops where a phrase can stop. A clause that a conjunction opens
// and the cut ends inside says less than the clause before it, and a phrase that ends on a word that
// cannot end one has stopped short of itself, so neither is where a shortened quote stops.
const TRAILING_CONJUNCTIONS = new Set(['and', 'but', 'or', 'so', 'because'])
const WORDS_THAT_CANNOT_END_A_PHRASE = new Set([
  'the',
  'a',
  'an',
  'this',
  'that',
  'these',
  'those',
  'my',
  'your',
  'our',
  'their',
  'its',
  'any',
  'some',
  'every',
  'each',
  'no',
  'all',
  'both',
  'many',
  'much',
  'more',
  'most',
  'few',
  'such',
  'and',
  'but',
  'or',
  'so',
  'because',
  'if',
  'then',
  'than',
  'as',
  'which',
  'who',
  'whom',
  'whose',
  'when',
  'where',
  'while',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'have',
  'has',
  'had',
  'do',
  'does',
  'did',
  'will',
  'would',
  'can',
  'could',
  'should',
  'must',
  'may',
  'might',
  'shall',
])
// A clause is only worth dropping when what is left of the quote still carries most of it.
const SHARE_KEPT_WHEN_CLAUSE_IS_DROPPED = 0.5
const SEPARATORS = ' ,;:—–'

function firstSentenceOf(answer: string): string {
  const trimmed = answer.trim()
  const end = trimmed.search(/[.!?](\s|$)/u)
  return end === -1 ? trimmed : trimmed.slice(0, end + 1)
}

function withoutTrailingPunctuation(sentence: string): string {
  return sentence.trim().replace(/[.!?]$/u, '')
}

/** The end of the last whole word that fits, so a shortened quote never stops in the middle of one. */
function wordBoundaryAt(sentence: string, limit: number): number {
  const boundaryBefore = sentence.lastIndexOf(' ', limit)
  if (boundaryBefore !== -1) {
    return boundaryBefore
  }
  const boundaryAfter = sentence.indexOf(' ', limit)
  return boundaryAfter === -1 ? sentence.length : boundaryAfter
}

function bareWord(word: string): string {
  return word.replaceAll(/[^a-z']/giu, '').toLowerCase()
}

function endsAPhrase(word: string): boolean {
  return !WORDS_THAT_CANNOT_END_A_PHRASE.has(bareWord(word))
}

/** The words up to the last one that can end a phrase, so the quote does not stop short of itself. */
function withoutWordThatCannotEndAPhrase(phrase: string): string {
  const words = phrase.split(' ')
  return words.slice(0, words.findLastIndex(endsAPhrase) + 1).join(' ')
}

function withoutUnfinishedClause(cut: string): string {
  const words = cut.split(' ')
  const clauseStart = words.findLastIndex((word) => TRAILING_CONJUNCTIONS.has(bareWord(word)))
  if (clauseStart === -1) {
    return cut
  }
  const kept = words.slice(0, clauseStart).join(' ')
  return kept.length < cut.length * SHARE_KEPT_WHEN_CLAUSE_IS_DROPPED ? cut : kept
}

function withoutTrailingSeparators(phrase: string): string {
  const characters = [...phrase]
  const lastKept = characters.findLastIndex((character) => !SEPARATORS.includes(character))
  return characters.slice(0, lastKept + 1).join('')
}

function shortenedQuote(sentence: string, limit: number): string {
  if (sentence.length <= limit) {
    return sentence
  }
  const cut = sentence.slice(0, wordBoundaryAt(sentence, limit))
  const finished = withoutWordThatCannotEndAPhrase(withoutUnfinishedClause(cut))
  return `${withoutTrailingSeparators(finished)}…`
}

function quoteOf(answer: string): string {
  return shortenedQuote(
    withoutTrailingPunctuation(firstSentenceOf(answer)),
    MAX_QUOTED_ANSWER_LENGTH,
  )
}

function answerTo(questions: readonly PlanningQuestion[], questionId: string): string | undefined {
  return questions.find((question) => question.id === questionId)?.answer
}

export class MissingFirstAttemptSourceError extends Error {
  constructor(stage: PlanningStage) {
    super(`The agent cannot make its first attempt at ${stage} without the document before it.`)
    this.name = 'MissingFirstAttemptSourceError'
  }
}

function paragraphAfterFirstSection(markdown: string): string | undefined {
  const lines = markdown.split('\n').map((line) => line.trim())
  const headingIndex = lines.findIndex((line) => SECTION_HEADING.test(line))
  if (headingIndex === -1) {
    return undefined
  }
  const body = lines.slice(headingIndex + 1)
  const start = body.findIndex((line) => line.length > 0)
  if (start === -1) {
    return undefined
  }
  const paragraph: string[] = []
  for (const line of body.slice(start)) {
    if (line.length === 0) {
      break
    }
    paragraph.push(line)
  }
  return paragraph.join(' ')
}

function quotedPhraseOf(markdown: string | undefined, stage: PlanningStage): string {
  const paragraph = markdown === undefined ? undefined : paragraphAfterFirstSection(markdown)
  if (paragraph === undefined) {
    throw new MissingFirstAttemptSourceError(stage)
  }
  return shortenedQuote(
    withoutTrailingPunctuation(firstSentenceOf(paragraph)),
    MAX_QUOTED_PHRASE_LENGTH,
  )
}

/**
 * The block a stage opens with. The agent makes its first attempt at the stage's work from the
 * document the stage before it wrote, and quotes a phrase from that document so a reader can see
 * the agent read their work rather than inventing from nothing.
 */
export function openingFirstAttempt(input: {
  readonly stage: PlanningStage
  readonly previousMarkdown: string | undefined
}): AgentFirstAttempt | undefined {
  const script = stageQuestionScript(input.stage)
  if (!script.asks || script.firstAttempt === undefined) {
    return undefined
  }
  return {
    title: script.firstAttempt.title(quotedPhraseOf(input.previousMarkdown, input.stage)),
    lines: script.firstAttempt.lines,
  }
}

/**
 * The second round is the agent reading the first: every follow-up quotes the words the person
 * actually wrote, so a reader can see which answer the agent is following up on.
 */
export function followUpQuestions(input: {
  readonly stage: PlanningStage
  readonly questions: readonly PlanningQuestion[]
}): readonly PlanningQuestion[] {
  const script = stageQuestionScript(input.stage)
  if (!script.asks) {
    return []
  }
  return script.followUps.flatMap((template) => {
    const answer = answerTo(input.questions, template.quotes)
    if (answer === undefined) {
      return []
    }
    return [
      {
        id: template.id,
        round: FOLLOW_UP_ROUND,
        question: template.ask(quoteOf(answer)),
        why: template.why,
      },
    ]
  })
}

interface ProposedPassage {
  readonly question: string
  readonly quote: string
  readonly wordings: readonly [string, string]
}

function asSentence(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`
}

function withoutLeadingConnective(clause: string): string {
  return clause.replace(/^(and|but|so|because)\s+/iu, '')
}

function proposedWordings(sentence: string): readonly [string, string] | undefined {
  const commaIndex = sentence.indexOf(',')
  if (commaIndex === -1) {
    return undefined
  }
  const opening = withoutTrailingPunctuation(sentence.slice(0, commaIndex)).trim()
  const closing = withoutLeadingConnective(
    withoutTrailingPunctuation(sentence.slice(commaIndex + 1)).trim(),
  )
  if (opening.length === 0 || closing.length === 0) {
    return undefined
  }
  return [asSentence(opening), asSentence(closing)]
}

function proposedPassageOf(
  question: PlanningQuestion,
  markdown: string,
): ProposedPassage | undefined {
  if (question.answer === undefined) {
    return undefined
  }
  const quote = firstSentenceOf(question.answer)
  const wordings = markdown.includes(quote) ? proposedWordings(quote) : undefined
  if (wordings === undefined) {
    return undefined
  }
  return { question: question.question, quote, wordings }
}

export interface MockProposal {
  readonly quote: string
  readonly heading: string
  readonly body: string
}

/**
 * The agent's one proposal per draft. It names a sentence of the draft that carries an answer the
 * person wrote as two clauses and offers each clause as a shorter wording, so both alternatives are
 * the person's own words and neither is made up. A draft whose answers hold no such sentence
 * carries no proposal, because there is no pair of alternatives to offer.
 */
export function proposalForDraft(input: {
  readonly questions: readonly PlanningQuestion[]
  readonly markdown: string
}): MockProposal | undefined {
  const passage = input.questions
    .map((question) => proposedPassageOf(question, input.markdown))
    .find((candidate): candidate is ProposedPassage => candidate !== undefined)
  if (passage === undefined) {
    return undefined
  }
  return {
    quote: passage.quote,
    heading: passage.question,
    body: [
      'I can say that sentence in two shorter ones instead, and both say less than it does:',
      '',
      `1. “${passage.wordings[0]}.”`,
      `2. “${passage.wordings[1]}.”`,
      '',
      'Take either of them, or tell me what I cannot do instead.',
    ].join('\n'),
  }
}

const MILESTONE_ANSWERS_QUESTION_ID = 'q-milestones'
const DELIVERABLE_QUESTION_IDS = ['q-acceptance', 'q-order', 'q-cut'] as const
const MILESTONE_COUNT_CLAUSE = /^(one|two|three|four|five|\d+)\s+milestones?$/iu
// A name is split on its comma or on the word joining two names. One space either side of that
// word is enough, because every clause is trimmed before it is named.
const NAME_SEPARATOR = /,|\sand\s/u

function clauseTitles(answer: string): readonly string[] {
  return answer
    .split(NAME_SEPARATOR)
    .map(withoutTrailingPunctuation)
    .filter((clause) => clause.length > 0)
}

function milestoneTitles(questions: readonly PlanningQuestion[]): readonly string[] {
  const answer = answerTo(questions, MILESTONE_ANSWERS_QUESTION_ID)
  if (answer === undefined) {
    return []
  }
  const clauses = clauseTitles(answer)
  const first = clauses[0]
  const named =
    first !== undefined && MILESTONE_COUNT_CLAUSE.test(first) ? clauses.slice(1) : clauses
  return named.map(asSentence)
}

interface DeliveryDeliverable {
  readonly title: string
  readonly acceptance: string
}

function deliverablesOf(questions: readonly PlanningQuestion[]): readonly DeliveryDeliverable[] {
  return DELIVERABLE_QUESTION_IDS.flatMap((questionId) => {
    const answer = answerTo(questions, questionId)
    if (answer === undefined) {
      return []
    }
    const title = clauseTitles(firstSentenceOf(answer))[0]
    return title === undefined ? [] : [{ title: asSentence(title), acceptance: answer }]
  })
}

function milestoneIndexOf(
  position: number,
  deliverableCount: number,
  milestoneCount: number,
): number {
  return Math.floor((position * milestoneCount) / deliverableCount)
}

function deliverableMarkdown(
  deliverable: DeliveryDeliverable,
  milestoneOrdinal: number,
  position: number,
): readonly string[] {
  return [
    `#### D${String(milestoneOrdinal)}.${String(position + 1)}: ${deliverable.title}`,
    '',
    '- Acceptance criteria:',
    `  - ${deliverable.acceptance}`,
    '',
  ]
}

function deliveryPlanMarkdown(input: {
  readonly title: string
  readonly questions: readonly PlanningQuestion[]
}): string {
  const milestones = milestoneTitles(input.questions)
  const deliverables = deliverablesOf(input.questions)
  const sections = milestones.flatMap((milestone, milestoneIndex) => {
    const assigned = deliverables.filter(
      (_deliverable, position) =>
        milestoneIndexOf(position, deliverables.length, milestones.length) === milestoneIndex,
    )
    return [
      `### M${String(milestoneIndex + 1)}: ${milestone}`,
      '',
      ...assigned.flatMap((deliverable, position) =>
        deliverableMarkdown(deliverable, milestoneIndex + 1, position),
      ),
    ]
  })
  return [
    `# ${input.title}`,
    '',
    `Written from your ${String(input.questions.length)} answers.`,
    '',
    '## Milestones and deliverables',
    '',
    ...sections,
  ].join('\n')
}

function answersMarkdown(input: {
  readonly title: string
  readonly questions: readonly PlanningQuestion[]
}): string {
  const sections = input.questions.flatMap((question) =>
    question.answer === undefined ? [] : [`## ${question.question}\n\n${question.answer}\n`],
  )
  return `# ${input.title}\n\nWritten from your ${String(sections.length)} answers.\n\n${sections.join('\n')}`
}

export function draftMarkdown(input: {
  readonly stage: PlanningStage
  readonly title: string
  readonly questions: readonly PlanningQuestion[]
}): string {
  if (input.stage === 'delivery-planning') {
    return deliveryPlanMarkdown(input)
  }
  return answersMarkdown(input)
}
