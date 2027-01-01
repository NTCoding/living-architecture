import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'

/**
 * What a comment needs to find its passage in the document.
 * @riviere-role ui-component
 */
export type AnchoredComment = Pick<CommentThreadSnapshot, 'id' | 'anchor'>

/** @riviere-role ui-component */
export interface ResolvedInlineThreadRange {
  readonly threadId: string
  readonly from: number
  readonly to: number
}

/**
 * @riviere-role ui-component
 * The passages a comment is drawn on. Two comments that anchor to the same passage share one
 * range, because one sentence read twice is still one sentence on the page; the ids arrive with the
 * comments of the passage that are still open first, so a click opens outstanding work before it
 * opens history.
 */
export interface HighlightRange {
  readonly from: number
  readonly to: number
  readonly threadIds: readonly string[]
}

interface DocumentText {
  readonly text: string
  readonly charPositions: readonly number[]
  readonly blocks: readonly PlacedBlock[]
}

interface PlacedBlock {
  readonly startIndex: number
  readonly headingPath: string
}

interface CandidateRange {
  readonly threadId: string
  readonly from: number
  readonly to: number
  readonly prefix: string
  readonly suffix: string
  readonly headingPath: string
}

const CONTEXT_WINDOW = 24

interface RawBlock {
  readonly text: string
  readonly charPositions: readonly number[]
  readonly endPosition: number
  readonly isHeading: boolean
}

function collectRawBlocks(doc: ProseMirrorNode): readonly RawBlock[] {
  const blocks: RawBlock[] = []

  doc.descendants((node, pos) => {
    if (!node.isTextblock) {
      return true
    }
    const textParts: string[] = []
    const charPositions: number[] = []
    node.forEach((child, offset) => {
      if (!child.isText || child.text === undefined) {
        return
      }
      const basePos = pos + 1 + offset
      textParts.push(...child.text)
      charPositions.push(...Array.from(child.text, (_character, index) => basePos + index))
    })
    blocks.push({
      text: textParts.join(''),
      charPositions,
      endPosition: pos + node.nodeSize - 1,
      isHeading: node.type.name === 'heading',
    })
    return false
  })

  return blocks
}

function headingPathFor(blocks: readonly RawBlock[], index: number): string {
  const ownBlock = blocks[index]
  if (ownBlock?.isHeading === true) {
    return ownBlock.text.trim()
  }
  const heading = blocks
    .slice(0, index)
    .reverse()
    .find((block) => block.isHeading && block.text.trim().length > 0)
  return heading === undefined ? 'Document' : heading.text.trim()
}

/**
 * The whole document as one text, with one space between two blocks. A comment stores its quote the
 * same way, so a passage that runs over several blocks is found like any other.
 */
function readDocumentText(doc: ProseMirrorNode): DocumentText {
  const rawBlocks = collectRawBlocks(doc)
  const charPositions: number[] = []
  const blocks = rawBlocks.map((block, index): PlacedBlock => {
    const startIndex = charPositions.length
    charPositions.push(...block.charPositions, block.endPosition)
    return { startIndex, headingPath: headingPathFor(rawBlocks, index) }
  })
  return { text: rawBlocks.map((block) => block.text).join(' '), charPositions, blocks }
}

function findOccurrences(text: string, quote: string, searchFrom: number): readonly number[] {
  const index = text.indexOf(quote, searchFrom)
  if (index === -1) {
    return []
  }
  return [index, ...findOccurrences(text, quote, index + 1)]
}

function findQuoteCandidates(
  document: DocumentText,
  thread: AnchoredComment,
): readonly CandidateRange[] {
  const { quote } = thread.anchor
  if (quote.length === 0) {
    return []
  }
  return findOccurrences(document.text, quote, 0).flatMap((matchIndex) => {
    const matchEnd = matchIndex + quote.length
    const from = document.charPositions[matchIndex]
    const lastCharPosition = document.charPositions[matchEnd - 1]
    const block = document.blocks.findLast((placed) => placed.startIndex <= matchIndex)
    if (from === undefined || lastCharPosition === undefined || block === undefined) {
      return []
    }
    return [
      {
        threadId: thread.id,
        from,
        to: lastCharPosition + 1,
        prefix: document.text.slice(Math.max(0, matchIndex - CONTEXT_WINDOW), matchIndex),
        suffix: document.text.slice(matchEnd, matchEnd + CONTEXT_WINDOW),
        headingPath: block.headingPath,
      },
    ]
  })
}

function headingScore(candidate: CandidateRange, thread: AnchoredComment): number {
  if (candidate.headingPath === thread.anchor.headingPath) {
    return 4
  }
  return thread.anchor.headingPath.startsWith(candidate.headingPath) ? 2 : 0
}

function surroundingScore(candidate: CandidateRange, thread: AnchoredComment): number {
  const prefixScore =
    thread.anchor.prefix.length > 0 && candidate.prefix.endsWith(thread.anchor.prefix) ? 3 : 0
  const suffixScore =
    thread.anchor.suffix.length > 0 && candidate.suffix.startsWith(thread.anchor.suffix) ? 3 : 0
  return prefixScore + suffixScore
}

function contextScore(candidate: CandidateRange, thread: AnchoredComment): number {
  return headingScore(candidate, thread) + surroundingScore(candidate, thread)
}

function isSameRange(left: CandidateRange, right: CandidateRange): boolean {
  return left.from === right.from && left.to === right.to
}

function overlapsClaimed(candidate: CandidateRange, claimed: readonly CandidateRange[]): boolean {
  return claimed.some((range) => candidate.from < range.to && candidate.to > range.from)
}

/**
 * @riviere-role ui-component
 * Resolves at most one ProseMirror range per inline comment thread. Every occurrence of the quote
 * is a candidate, and the prefix and the suffix around it decide which one the anchor meant: the
 * most corroborated candidate is claimed first, across all threads, so a thread that names its
 * surroundings keeps its occurrence even when an earlier thread also quotes that string. A range
 * that merely overlaps a claimed one is dropped rather than guessed at. A comment with no passage
 * of its own shares the very passage another comment already holds when its anchor names exactly
 * that passage, because two comments on one sentence are one passage with two comments, not two
 * passages.
 */
export function resolveInlineThreadRanges(
  doc: ProseMirrorNode,
  threads: readonly AnchoredComment[],
): readonly ResolvedInlineThreadRange[] {
  if (threads.length === 0) {
    return []
  }
  const document = readDocumentText(doc)
  const ranked = threads
    .flatMap((thread) =>
      findQuoteCandidates(document, thread).map((candidate) => ({
        candidate,
        score: contextScore(candidate, thread),
      })),
    )
    .sort((left, right) => {
      const scoreDiff = right.score - left.score
      if (scoreDiff !== 0) {
        return scoreDiff
      }
      const positionDiff = left.candidate.from - right.candidate.from
      return positionDiff === 0
        ? left.candidate.threadId.localeCompare(right.candidate.threadId)
        : positionDiff
    })

  const claimed: CandidateRange[] = []
  const resolved: ResolvedInlineThreadRange[] = []
  const unplaced: CandidateRange[] = []
  for (const { candidate } of ranked) {
    if (resolved.some((range) => range.threadId === candidate.threadId)) {
      continue
    }
    if (overlapsClaimed(candidate, claimed)) {
      unplaced.push(candidate)
      continue
    }
    claimed.push(candidate)
    resolved.push({ threadId: candidate.threadId, from: candidate.from, to: candidate.to })
  }

  for (const candidate of unplaced) {
    if (resolved.some((range) => range.threadId === candidate.threadId)) {
      continue
    }
    const shared = claimed.find((range) => isSameRange(range, candidate))
    if (shared === undefined) {
      continue
    }
    resolved.push({ threadId: candidate.threadId, from: shared.from, to: shared.to })
  }
  return resolved
}

function isOpenThread(thread: CommentThreadSnapshot): boolean {
  return thread.status === 'open'
}

/**
 * @riviere-role ui-component
 * Draws the highlights. Ranges that cover the same passage become one highlight carrying every
 * comment anchored to it, so a comment is never highlighted twice, and its ids are ordered open
 * comments first so a click on the passage opens the comment that still wants an answer.
 */
export function groupHighlightRanges(
  ranges: readonly ResolvedInlineThreadRange[],
  threads: readonly CommentThreadSnapshot[],
): readonly HighlightRange[] {
  const openIds = new Set(threads.filter(isOpenThread).map((thread) => thread.id))
  const grouped: { from: number; to: number; threadIds: string[] }[] = []
  for (const range of ranges) {
    const existing = grouped.find((group) => group.from === range.from && group.to === range.to)
    if (existing === undefined) {
      grouped.push({ from: range.from, to: range.to, threadIds: [range.threadId] })
      continue
    }
    existing.threadIds.push(range.threadId)
  }
  return grouped.map((group) => ({
    from: group.from,
    to: group.to,
    threadIds: [...group.threadIds].sort((left, right) => {
      const openDiff = (openIds.has(left) ? 0 : 1) - (openIds.has(right) ? 0 : 1)
      return openDiff === 0 ? left.localeCompare(right) : openDiff
    }),
  }))
}
