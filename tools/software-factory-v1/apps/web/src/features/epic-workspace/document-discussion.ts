import type {
  CommentThreadSnapshot,
  PlanningDocumentType,
} from '@software-factory/planning-published-language'

/** @riviere-role ui-component */
export interface DocumentDiscussion {
  readonly documentThreads: readonly CommentThreadSnapshot[]
  readonly openCount: number
  readonly resolvedCount: number
  readonly marginThreads: readonly CommentThreadSnapshot[]
  readonly passageThreads: readonly CommentThreadSnapshot[]
}

function isOpenThread(thread: CommentThreadSnapshot): boolean {
  return thread.status === 'open'
}

/**
 * @riviere-role ui-component
 * One list decides the whole discussion of a document: the plates the margin draws and the passages
 * the editor highlights are both cut from it, so a highlight cannot exist without a plate and no
 * comment is ever counted twice. A passage is a thread whose anchor still meets its text; a thread
 * whose passage is gone keeps its plate and is named there rather than highlighted anywhere.
 */
export function resolveDocumentDiscussion(input: {
  readonly threads: readonly CommentThreadSnapshot[]
  readonly docType: PlanningDocumentType
  readonly showResolved: boolean
}): DocumentDiscussion {
  const documentThreads = input.threads.filter((thread) => thread.docType === input.docType)
  const openThreads = documentThreads.filter(isOpenThread)
  const resolvedThreads = documentThreads.filter((thread) => !isOpenThread(thread))
  const marginThreads = input.showResolved ? [...openThreads, ...resolvedThreads] : openThreads
  return {
    documentThreads,
    openCount: openThreads.length,
    resolvedCount: resolvedThreads.length,
    marginThreads,
    passageThreads: marginThreads.filter((thread) => thread.anchorState === 'attached'),
  }
}
