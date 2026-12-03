import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'

/** @riviere-role ui-component */
export interface ResolvedInlineThreadRange {
  readonly threadId: string
  readonly from: number
  readonly to: number
}

interface TextblockEntry {
  readonly text: string
  readonly charPositions: readonly number[]
  readonly headingPath: string
}

interface CandidateRange {
  readonly from: number
  readonly to: number
  readonly prefix: string
  readonly suffix: string
  readonly headingPath: string
}

const CONTEXT_WINDOW = 24

function collectTextblocks(doc: ProseMirrorNode): readonly TextblockEntry[] {
  const blocks: TextblockEntry[] = []
  let activeHeading = 'Document'

  doc.descendants((node, pos) => {
    if (!node.isTextblock) {
      return true
    }
    const textParts: string[] = []
    const charPositions: number[] = []
    node.forEach((child, offset) => {
      if (child.isText && child.text) {
        const basePos = pos + 1 + offset
        for (let index = 0; index < child.text.length; index += 1) {
          textParts.push(child.text[index] ?? '')
          charPositions.push(basePos + index)
        }
      }
    })
    const blockText = textParts.join('')
    if (node.type.name === 'heading') {
      const trimmed = blockText.trim()
      if (trimmed.length > 0) {
        activeHeading = trimmed
      }
    }
    if (blockText.length > 0) {
      blocks.push({ text: blockText, charPositions, headingPath: activeHeading })
    }
    return false
  })

  return blocks
}

function findQuoteCandidates(
  blocks: readonly TextblockEntry[],
  quote: string,
): readonly CandidateRange[] {
  if (quote.length === 0) {
    return []
  }
  const candidates: CandidateRange[] = []
  for (const block of blocks) {
    let searchFrom = 0
    while (searchFrom <= block.text.length - quote.length) {
      const matchIndex = block.text.indexOf(quote, searchFrom)
      if (matchIndex === -1) {
        break
      }
      const from = block.charPositions[matchIndex]
      const endCharPos = block.charPositions[matchIndex + quote.length - 1]
      if (from !== undefined && endCharPos !== undefined) {
        candidates.push({
          from,
          to: endCharPos + 1,
          prefix: block.text.slice(Math.max(0, matchIndex - CONTEXT_WINDOW), matchIndex),
          suffix: block.text.slice(
            matchIndex + quote.length,
            Math.min(block.text.length, matchIndex + quote.length + CONTEXT_WINDOW),
          ),
          headingPath: block.headingPath,
        })
      }
      searchFrom = matchIndex + 1
    }
  }
  return candidates
}

function scoreCandidate(candidate: CandidateRange, thread: CommentThreadSnapshot): number {
  let score = 0
  if (candidate.headingPath === thread.anchor.headingPath) {
    score += 4
  } else if (thread.anchor.headingPath.endsWith(candidate.headingPath)) {
    score += 2
  }
  if (thread.anchor.prefix.length > 0 && candidate.prefix.endsWith(thread.anchor.prefix)) {
    score += 3
  }
  if (thread.anchor.suffix.length > 0 && candidate.suffix.startsWith(thread.anchor.suffix)) {
    score += 3
  }
  return score
}

function overlapsClaimed(
  candidate: CandidateRange,
  claimed: readonly ResolvedInlineThreadRange[],
): boolean {
  return claimed.some((range) => candidate.from < range.to && candidate.to > range.from)
}

/**
 * @riviere-role ui-component
 * Resolves at most one non-overlapping ProseMirror range per inline comment thread, preferring
 * occurrences whose surrounding prefix, suffix and heading path match the thread's anchor.
 */
export function resolveInlineThreadRanges(
  doc: ProseMirrorNode,
  threads: readonly CommentThreadSnapshot[],
): readonly ResolvedInlineThreadRange[] {
  if (threads.length === 0) {
    return []
  }
  const blocks = collectTextblocks(doc)
  const resolved: ResolvedInlineThreadRange[] = []

  for (const thread of threads) {
    const candidates = findQuoteCandidates(blocks, thread.anchor.quote)
    const ranked = [...candidates].sort((left, right) => {
      const scoreDiff = scoreCandidate(right, thread) - scoreCandidate(left, thread)
      return scoreDiff === 0 ? left.from - right.from : scoreDiff
    })
    const chosen = ranked.find((candidate) => !overlapsClaimed(candidate, resolved))
    if (chosen !== undefined) {
      resolved.push({ threadId: thread.id, from: chosen.from, to: chosen.to })
    }
  }

  return resolved
}
