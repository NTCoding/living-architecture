import type { PlanningQuestion } from '@software-factory/planning-published-language'
import { asSentence, firstSentenceOf, withoutTrailingPunctuation } from './sentence-text'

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
const LIST_MARKER = /^- /u
const JOINED_CLAUSES = /, (?:and|but|so) /u
const FEWEST_WORDS_OF_A_SENTENCE = 3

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
  const line = trimmed.replace(LIST_MARKER, '')
  return { ...scan, prose: [...scan.prose, { heading: scan.heading, line }] }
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

function couldBeASentence(clause: string | undefined): clause is string {
  return clause !== undefined && clause.split(' ').length >= FEWEST_WORDS_OF_A_SENTENCE
}

function proposedWordings(sentence: string): readonly [string, string] | undefined {
  const [opening, closing, ...others] = withoutTrailingPunctuation(sentence).split(JOINED_CLAUSES)
  if (others.length > 0 || !couldBeASentence(opening) || !couldBeASentence(closing)) {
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
 * The one comment of the scripted agent on its own draft: a long sentence that could be two. It
 * prefers a sentence with an answer of the person. Without a sentence like that, there is no comment.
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
      'I’d make this two sentences, because it’s easier to read:',
      '',
      `“${passage.wordings[0]}. ${passage.wordings[1]}.”`,
    ].join('\n'),
  }
}
