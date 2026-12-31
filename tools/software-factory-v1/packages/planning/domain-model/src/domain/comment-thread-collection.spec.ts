import { describe, expect, it } from 'vitest'
import { CommentThread, CommentThreadNotFoundError, CommentThreadResolvedError } from '../index'
import { CommentThreadCollection } from './comment-thread-collection'

const RAISED_AT = '2026-11-28T10:00:00.000Z'
const EDITED_AT = '2026-11-28T10:05:00.000Z'

function threadOn(input: {
  readonly id: string
  readonly docType: 'prd' | 'architecture'
  readonly quote: string
}): CommentThread {
  return CommentThread.fromNewThread({
    id: input.id,
    epicSlug: 'software-factory-ux',
    docType: input.docType,
    anchor: { quote: input.quote, prefix: '', suffix: '', headingPath: '## Decision' },
    messageId: `m-${input.id}`,
    author: 'human',
    body: 'Clarify',
    nowIso: RAISED_AT,
  })
}

const ON_PRD = threadOn({ id: 'T-01', docType: 'prd', quote: 'collaborative review' })
const ON_ARCHITECTURE = threadOn({ id: 'T-02', docType: 'architecture', quote: 'one adapter' })

function collectionOf(...threads: readonly CommentThread[]): CommentThreadCollection {
  return CommentThreadCollection.fromSnapshots(threads.map((thread) => thread.toSnapshot()))
}

function prdWith(markdown: string) {
  return {
    epicSlug: 'software-factory-ux',
    docType: 'prd',
    title: 'PRD',
    markdown,
    revision: 'a'.repeat(64),
    status: 'draft',
    updatedAt: EDITED_AT,
  } as const
}

describe('CommentThreadCollection', () => {
  it('gives the next thread the number after the last one', () => {
    expect(collectionOf(ON_PRD, ON_ARCHITECTURE).nextOrdinal()).toBe(3)
  })

  it('leaves resolved threads out of the open count', () => {
    const resolved = ON_PRD.resolve(EDITED_AT)

    expect(collectionOf(resolved, ON_ARCHITECTURE).openCount()).toBe(1)
  })

  it('finds a thread by its id', () => {
    expect(collectionOf(ON_PRD, ON_ARCHITECTURE).withId('T-02').toSnapshot()).toStrictEqual(
      ON_ARCHITECTURE.toSnapshot(),
    )
  })

  it('throws CommentThreadNotFoundError for an id it does not have', () => {
    expect(() => collectionOf(ON_PRD).withId('T-99')).toThrow(CommentThreadNotFoundError)
  })

  it('finds an open thread by its id', () => {
    expect(collectionOf(ON_PRD, ON_ARCHITECTURE).openWithId('T-02').toSnapshot()).toStrictEqual(
      ON_ARCHITECTURE.toSnapshot(),
    )
  })

  it('throws CommentThreadResolvedError when the thread that has to be open is resolved', () => {
    expect(() => collectionOf(ON_PRD.resolve(EDITED_AT)).openWithId('T-01')).toThrow(
      new CommentThreadResolvedError('T-01'),
    )
  })

  it('adds a thread after the ones it has', () => {
    const threads = collectionOf(ON_PRD).add(ON_ARCHITECTURE).toSnapshots()

    expect(threads.map((thread) => thread.id)).toStrictEqual(['T-01', 'T-02'])
  })

  it('replaces only the thread with the same id', () => {
    const threads = collectionOf(ON_PRD, ON_ARCHITECTURE)
      .replace(ON_PRD.resolve(EDITED_AT))
      .toSnapshots()

    expect(threads.map((thread) => thread.status)).toStrictEqual(['resolved', 'open'])
  })

  it('reports the threads that lost their passage in the new document', () => {
    const { threads, detachedThreadIds } = collectionOf(
      ON_PRD,
      ON_ARCHITECTURE,
    ).reconcileWithDocument({ document: prdWith('# PRD\n\nRewritten.'), nowIso: EDITED_AT })

    expect(detachedThreadIds).toStrictEqual(['T-01'])
    expect(threads.toSnapshots().map((thread) => thread.anchorState)).toStrictEqual([
      'detached',
      'attached',
    ])
  })

  it('does not report a thread that was detached before the edit', () => {
    const { threads } = collectionOf(ON_PRD).reconcileWithDocument({
      document: prdWith('# PRD\n\nRewritten.'),
      nowIso: EDITED_AT,
    })

    expect(
      threads.reconcileWithDocument({
        document: prdWith('# PRD\n\nRewritten again.'),
        nowIso: EDITED_AT,
      }).detachedThreadIds,
    ).toStrictEqual([])
  })
})
