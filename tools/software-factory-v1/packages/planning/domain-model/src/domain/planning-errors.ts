/** @riviere-role domain-error */
export class EpicNotFoundError extends Error {
  constructor(slug: string) {
    super(`Epic '${slug}' was not found.`)
    this.name = 'EpicNotFoundError'
  }
}

/** @riviere-role domain-error */
export class DuplicateEpicError extends Error {
  constructor(slug: string) {
    super(`Epic '${slug}' already exists.`)
    this.name = 'DuplicateEpicError'
  }
}

/** @riviere-role domain-error */
export class InvalidStageTransitionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidStageTransitionError'
  }
}

/** @riviere-role domain-error */
export class DocumentRevisionConflictError extends Error {
  constructor(
    readonly expectedRevision: string,
    readonly actualRevision: string,
  ) {
    super(`Document revision conflict: expected '${expectedRevision}', actual '${actualRevision}'.`)
    this.name = 'DocumentRevisionConflictError'
  }
}

/** @riviere-role domain-error */
export class PlanningDocumentNotFoundError extends Error {
  constructor(slug: string, docType: string) {
    super(`Planning document '${docType}' for epic '${slug}' was not found.`)
    this.name = 'PlanningDocumentNotFoundError'
  }
}

/** @riviere-role domain-error */
export class CommentThreadNotFoundError extends Error {
  constructor(threadId: string) {
    super(`Comment thread '${threadId}' was not found.`)
    this.name = 'CommentThreadNotFoundError'
  }
}

/** @riviere-role domain-error */
export class AgentEditNoticeNotFoundError extends Error {
  constructor(noticeId: string) {
    super(`Agent edit notice '${noticeId}' was not found.`)
    this.name = 'AgentEditNoticeNotFoundError'
  }
}
