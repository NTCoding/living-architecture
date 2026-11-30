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
export class PlanningQuestionNotFoundError extends Error {
  constructor(questionId: string) {
    super(`Planning question '${questionId}' was not found.`)
    this.name = 'PlanningQuestionNotFoundError'
  }
}

/** @riviere-role domain-error */
export class PlanningStageQuestionsNotFoundError extends Error {
  constructor(slug: string, stage: string) {
    super(`Planning questions for stage '${stage}' of epic '${slug}' were not found.`)
    this.name = 'PlanningStageQuestionsNotFoundError'
  }
}

/** @riviere-role domain-error */
export class AgentEditNoticeNotFoundError extends Error {
  constructor(noticeId: string) {
    super(`Agent edit notice '${noticeId}' was not found.`)
    this.name = 'AgentEditNoticeNotFoundError'
  }
}
