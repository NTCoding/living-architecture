import type {
  AgentFirstAttempt,
  PlanningQuestion,
  PlanningStage,
} from '@software-factory/planning-published-language'
import { stageQuestionScript } from './mock-agent-question-scripts'
import { shortenedQuote } from './shortened-quote'

const MAX_QUOTED_ANSWER_LENGTH = 120
const MAX_QUOTED_PHRASE_LENGTH = 56
const FOLLOW_UP_ROUND = 2
const SECTION_HEADING = /^##[ \t]+/

export function firstSentenceOf(answer: string): string {
  const trimmed = answer.trim()
  const end = trimmed.search(/[.!?](\s|$)/u)
  return end === -1 ? trimmed : trimmed.slice(0, end + 1)
}

export function withoutTrailingPunctuation(sentence: string): string {
  return sentence.trim().replace(/[.!?]$/u, '')
}

function quoteOf(answer: string): string {
  return shortenedQuote(
    withoutTrailingPunctuation(firstSentenceOf(answer)),
    MAX_QUOTED_ANSWER_LENGTH,
  )
}

export function answerTo(
  questions: readonly PlanningQuestion[],
  questionId: string,
): string | undefined {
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
  readonly heading: string
  readonly quote: string
  readonly wordings: readonly [string, string]
}

interface DraftProse {
  readonly heading: string | undefined
  readonly line: string
}

interface DraftSentence {
  readonly heading: string | undefined
  readonly sentence: string
}

interface ProseScan {
  readonly insideCodeFence: boolean
  readonly heading: string | undefined
  readonly prose: readonly DraftProse[]
}

const HEADING_MARKER = /^#{1,6}[ \t]+/u
const CODE_FENCE_MARKER = '```'
const SENTENCE_BREAK = /(?<=[.!?])\s+/u

function headingTextOf(trimmed: string): string | undefined {
  if (!HEADING_MARKER.test(trimmed)) {
    return undefined
  }
  return trimmed.replace(HEADING_MARKER, '').trim()
}

function scanProseLine(scan: ProseScan, rawLine: string): ProseScan {
  const trimmed = rawLine.trim()
  if (trimmed.startsWith(CODE_FENCE_MARKER)) {
    return { ...scan, insideCodeFence: !scan.insideCodeFence }
  }
  if (scan.insideCodeFence || trimmed.length === 0) {
    return scan
  }
  const heading = headingTextOf(trimmed)
  if (heading !== undefined) {
    return { ...scan, heading }
  }
  return { ...scan, prose: [...scan.prose, { heading: scan.heading, line: trimmed }] }
}

/**
 * The draft's own prose, line by line, each with the heading it stands under. A passage a comment
 * can be anchored to is one of these lines: the heading is a heading the draft really has, and the
 * sentence is one the draft really says, so the margin finds both where the draft puts them. Code
 * samples and headings are no prose, because a reader looking for the passage cannot be sent there.
 */
function draftProseOf(markdown: string): readonly DraftProse[] {
  return markdown.split('\n').reduce<ProseScan>(scanProseLine, {
    insideCodeFence: false,
    heading: undefined,
    prose: [],
  }).prose
}

function sentencePartsOf(line: string): readonly string[] {
  return line.split(SENTENCE_BREAK)
}

function sentenceOfProse(prose: readonly DraftProse[]): readonly DraftSentence[] {
  return prose.flatMap((entry) =>
    sentencePartsOf(entry.line).map((sentence) => ({ heading: entry.heading, sentence })),
  )
}

export function asSentence(text: string): string {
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

function proposedPassageOf(sentence: DraftSentence): ProposedPassage | undefined {
  const heading = sentence.heading
  if (heading === undefined) {
    return undefined
  }
  const wordings = proposedWordings(sentence.sentence)
  if (wordings === undefined) {
    return undefined
  }
  return { heading, quote: sentence.sentence, wordings }
}

function firstProposedPassage(
  sentences: readonly DraftSentence[],
  matches: (sentence: DraftSentence) => boolean,
): ProposedPassage | undefined {
  return sentences.reduce<ProposedPassage | undefined>(
    (found, sentence) => found ?? (matches(sentence) ? proposedPassageOf(sentence) : undefined),
    undefined,
  )
}

function answeredQuotes(questions: readonly PlanningQuestion[]): readonly string[] {
  return questions.flatMap((question) =>
    question.answer === undefined ? [] : [firstSentenceOf(question.answer)],
  )
}

export interface MockProposal {
  readonly quote: string
  readonly heading: string
  readonly body: string
}

/**
 * The agent's one proposal per draft. It quotes a sentence the draft really says and names the
 * heading the draft really puts that sentence under, so the margin finds both where the draft has
 * them. The sentence it prefers is one that carries an answer the person wrote, because then both
 * alternatives are the person's own words; a draft that says the answers in its own words instead
 * gets the first sentence of its prose that can be said in two, and a draft with no such sentence
 * gets no proposal, because there is no pair of alternatives to offer.
 */
export function proposalForDraft(input: {
  readonly questions: readonly PlanningQuestion[]
  readonly markdown: string
}): MockProposal | undefined {
  const sentences = sentenceOfProse(draftProseOf(input.markdown))
  const quotes = answeredQuotes(input.questions)
  const passage =
    firstProposedPassage(sentences, (sentence) =>
      quotes.some((quote) => sentence.sentence.includes(quote)),
    ) ?? firstProposedPassage(sentences, () => true)
  if (passage === undefined) {
    return undefined
  }
  return {
    quote: passage.quote,
    heading: passage.heading,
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
