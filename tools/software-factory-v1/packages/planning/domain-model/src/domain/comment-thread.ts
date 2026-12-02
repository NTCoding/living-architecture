import { CommentThreadReading } from '@software-factory/planning-published-language'
import type {
  CommentMessageSnapshot,
  CommentThreadSnapshot,
  PlanningAuthorRole,
  PlanningDocumentType,
  TextPassageAnchor,
  ThreadAnchorState,
} from '@software-factory/planning-published-language'

function resolveAnchorState(markdown: string, anchor: TextPassageAnchor): ThreadAnchorState {
  if (markdown.includes(anchor.quote)) {
    return 'attached'
  }
  return 'detached'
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
