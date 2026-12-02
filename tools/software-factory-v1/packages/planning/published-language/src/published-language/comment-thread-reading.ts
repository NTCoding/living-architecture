import type { CommentMessageSnapshot, CommentThreadSnapshot } from './planning-contracts'

/** @riviere-role domain-error */
export class InvalidCommentThreadReadMarkError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidCommentThreadReadMarkError'
  }
}

/** @riviere-role value-object */
export class CommentThreadReading {
  declare private readonly brand: 'CommentThreadReading'

  private constructor(private readonly thread: CommentThreadSnapshot) {}

  static fromSnapshot(thread: CommentThreadSnapshot): CommentThreadReading {
    return new CommentThreadReading(thread)
  }

  unreadMessages(): readonly CommentMessageSnapshot[] {
    const readMark = this.thread.lastReadMessageId
    if (readMark === undefined) {
      return []
    }
    const readMarkIndex = this.thread.messages.findIndex((message) => message.id === readMark)
    if (readMarkIndex === -1) {
      throw new InvalidCommentThreadReadMarkError(
        `Expected read mark '${readMark}' to be a message of thread '${this.thread.id}', got no such message.`,
      )
    }
    return this.thread.messages.slice(readMarkIndex + 1)
  }
}
