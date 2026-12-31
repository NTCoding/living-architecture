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
