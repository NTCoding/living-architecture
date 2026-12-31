import { CommentThreadReading } from '@software-factory/planning-published-language'
import type {
  CommentMessageSnapshot,
  CommentThreadSnapshot,
  PlanningAuthorRole,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  TextPassageAnchor,
  ThreadAnchorState,
} from '@software-factory/planning-published-language'

const LINK_TARGET = /\]\([^()]*\)/gu
const ORDERED_LIST_MARKER = /^[ \t]*\d+[.)]/gmu
const NEITHER_LETTER_NOR_DIGIT = /[^\p{L}\p{N}]+/gu

function lettersAndDigitsOf(text: string): string {
  return text.replaceAll(NEITHER_LETTER_NOR_DIGIT, '')
}

function resolveAnchorState(markdown: string, anchor: TextPassageAnchor): ThreadAnchorState {
  if (markdown.includes(anchor.quote)) {
    return 'attached'
  }
  const quoted = lettersAndDigitsOf(anchor.quote)
  const written = lettersAndDigitsOf(
    markdown.replaceAll(LINK_TARGET, ']').replaceAll(ORDERED_LIST_MARKER, ''),
  )
  return quoted.length > 0 && written.includes(quoted) ? 'attached' : 'detached'
}

function readMarkOfWriter(message: {
  readonly author: PlanningAuthorRole
  readonly messageId: string
}): Pick<CommentThreadSnapshot, 'lastReadMessageId'> {
  return message.author === 'human' ? { lastReadMessageId: message.messageId } : {}
}

/** @riviere-role value-object */
export class CommentThread {
  declare private readonly brand: 'CommentThread'

  private constructor(readonly snapshot: CommentThreadSnapshot) {}

  static fromSnapshot(snapshot: CommentThreadSnapshot): CommentThread {
    return new CommentThread(snapshot)
  }

  static fromNewThread(input: {
    readonly id: string
    readonly epicSlug: string
    readonly docType: PlanningDocumentType
    readonly anchor: TextPassageAnchor
    readonly messageId: string
    readonly author: PlanningAuthorRole
    readonly body: string
    readonly nowIso: string
  }): CommentThread {
    return new CommentThread({
      id: input.id,
      epicSlug: input.epicSlug,
      docType: input.docType,
      anchor: input.anchor,
      anchorState: 'attached',
      status: 'open',
      messages: [
        {
          id: input.messageId,
          author: input.author,
          body: input.body,
          createdAt: input.nowIso,
        },
      ],
      ...readMarkOfWriter(input),
      createdAt: input.nowIso,
      updatedAt: input.nowIso,
    })
  }

  reply(input: {
    readonly messageId: string
    readonly author: PlanningAuthorRole
    readonly body: string
    readonly nowIso: string
  }): CommentThread {
    return new CommentThread({
      ...this.snapshot,
      messages: [
        ...this.snapshot.messages,
        {
          id: input.messageId,
          author: input.author,
          body: input.body,
          createdAt: input.nowIso,
        },
      ],
      ...readMarkOfWriter(input),
      updatedAt: input.nowIso,
    })
  }

  markRead(): CommentThread {
    const newestMessage = this.snapshot.messages[this.snapshot.messages.length - 1]
    if (newestMessage === undefined || newestMessage.id === this.snapshot.lastReadMessageId) {
      return this
    }
    return new CommentThread({ ...this.snapshot, lastReadMessageId: newestMessage.id })
  }

  unreadMessages(): readonly CommentMessageSnapshot[] {
    return CommentThreadReading.fromSnapshot(this.snapshot).unreadMessages()
  }

  resolve(nowIso: string): CommentThread {
    return new CommentThread({
      ...this.snapshot,
      status: 'resolved',
      updatedAt: nowIso,
    })
  }

  reopen(nowIso: string): CommentThread {
    return new CommentThread({
      ...this.snapshot,
      status: 'open',
      updatedAt: nowIso,
    })
  }

  reconcileWithMarkdown(markdown: string, nowIso: string): CommentThread {
    const nextAnchorState = resolveAnchorState(markdown, this.snapshot.anchor)
    if (nextAnchorState === this.snapshot.anchorState) {
      return this
    }
    return new CommentThread({
      ...this.snapshot,
      anchorState: nextAnchorState,
      updatedAt: nowIso,
    })
  }

  toSnapshot(): CommentThreadSnapshot {
    return this.snapshot
  }
}

/** @riviere-role value-object */
export class CommentThreadCollection {
  declare private readonly brand: 'CommentThreadCollection'

  private constructor(private readonly items: readonly CommentThread[]) {}

  static fromThreads(items: readonly CommentThread[]): CommentThreadCollection {
    return new CommentThreadCollection(items)
  }

  reconcileWithDocument(input: {
    readonly document: PlanningDocumentSnapshot
    readonly nowIso: string
  }): {
    readonly threads: readonly CommentThread[]
    readonly detachedThreadIds: readonly string[]
  } {
    const detachedThreadIds: string[] = []
    const updated = this.items.map((thread) => {
      const current = thread.toSnapshot()
      if (current.docType !== input.document.docType) {
        return thread
      }
      const reconciled = thread.reconcileWithMarkdown(input.document.markdown, input.nowIso)
      if (
        current.anchorState !== 'detached' &&
        reconciled.toSnapshot().anchorState === 'detached'
      ) {
        detachedThreadIds.push(current.id)
      }
      return reconciled
    })
    return { threads: updated, detachedThreadIds }
  }
}
