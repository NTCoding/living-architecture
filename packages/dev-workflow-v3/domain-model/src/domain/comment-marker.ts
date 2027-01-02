import { z } from 'zod'
import type { Reviewer } from './agents/reviewer'
import { Reviewers } from './agents/reviewer'

const FACTORY_TAG = 'dev-workflow-v3'

/** The tags of the factory and of the maintainer workflow that ran before it. */
const FACTORY_TAGS: readonly string[] = [FACTORY_TAG, 'main-agent', 'workflow-orchestrator']

const FIRST_TAG = /^\[([\w -]{1,40})\]/

const AGREED = 'Confirmed with user:'
const REJECTED = '❌ **Rejected**:'
const DONE = 'Done as planned:'

const CYCLE_NUMBER_SCHEMA = z.number().int().positive()

type MarkerKind = 'finding' | 'agreed' | 'rejected' | 'done' | 'answer' | 'none'

/**
 * The words at the start of a comment that show whether an agent wrote it and what it decides.
 *
 * @riviere-role value-object
 */
export class CommentMarker {
  declare private readonly brand: 'CommentMarker'

  private constructor(
    private readonly markerKind: MarkerKind,
    private readonly markerReviewer: string | null,
    private readonly words: string,
  ) {}

  static fromFinding(cycleNumber: number, reviewer: Reviewer): CommentMarker {
    return new CommentMarker(
      'finding',
      reviewer.name(),
      `${tagsOf(cycleNumber)} [${reviewer.name()}]`,
    )
  }

  static fromResponse(
    cycleNumber: number,
    kind: 'agreed' | 'rejected' | 'done' | 'answer',
  ): CommentMarker {
    const tags = tagsOf(cycleNumber)
    switch (kind) {
      case 'agreed':
        return new CommentMarker(kind, null, `${tags} ${AGREED}`)
      case 'rejected':
        return new CommentMarker(kind, null, `${tags} ${REJECTED}`)
      case 'done':
        return new CommentMarker(kind, null, `${tags} ${DONE}`)
      case 'answer':
        return new CommentMarker(kind, null, tags)
    }
  }

  static parse(body: string): CommentMarker {
    const { tags, rest } = withoutTags(body.trimStart(), [])
    const reviewer = tags.find((tag) => isReviewerName(tag))
    const words = tags.map((tag) => `[${tag}]`).join(' ')
    if (reviewer !== undefined) return new CommentMarker('finding', reviewer, words)
    if (!tags.some((tag) => FACTORY_TAGS.includes(tag))) return new CommentMarker('none', null, '')
    if (rest.startsWith(AGREED)) return new CommentMarker('agreed', null, `${words} ${AGREED}`)
    if (rest.startsWith(REJECTED))
      return new CommentMarker('rejected', null, `${words} ${REJECTED}`)
    if (rest.startsWith(DONE)) return new CommentMarker('done', null, `${words} ${DONE}`)
    return new CommentMarker('answer', null, words)
  }

  kind(): MarkerKind {
    return this.markerKind
  }

  reviewer(): string | null {
    return this.markerReviewer
  }

  /** The comment that starts with this marker. */
  before(text: string): string {
    return this.words === '' ? text : `${this.words} ${text}`
  }

  /** The text of a comment without the marker it starts with. */
  textAfter(body: string): string {
    if (this.markerKind === 'none') return body.trim()
    const { rest } = withoutTags(body.trimStart(), [])
    const decision = [AGREED, REJECTED, DONE].find((words) => rest.startsWith(words))
    return decision === undefined ? rest.trim() : rest.slice(decision.length).trim()
  }
}

type TaggedText = { readonly tags: readonly string[]; readonly rest: string }

function withoutTags(text: string, tags: readonly string[]): TaggedText {
  const tag = FIRST_TAG.exec(text)?.[1]
  if (tag === undefined) return { tags, rest: text }
  return withoutTags(text.slice(tag.length + 2).trimStart(), [...tags, tag])
}

function isReviewerName(tag: string): boolean {
  return Reviewers.singleton()
    .all()
    .some((reviewer) => reviewer.name() === tag)
}

function tagsOf(cycleNumber: number): string {
  return `[${FACTORY_TAG}] [cycle ${String(CYCLE_NUMBER_SCHEMA.parse(cycleNumber))}]`
}
