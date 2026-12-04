import type { PlanningDocumentType } from '@software-factory/planning-published-language'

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
export class QuestionRoundSizeError extends Error {
  constructor(
    readonly stage: string,
    readonly round: number,
    readonly expectedCount: number,
    readonly actualCount: number,
  ) {
    super(
      `A stage opens on ${String(expectedCount)} questions, and round ${String(round)} of '${stage}' holds ${String(actualCount)}.`,
    )
    this.name = 'QuestionRoundSizeError'
  }
}

/** @riviere-role domain-error */
export class DocumentNotDraftableError extends Error {
  constructor(
    readonly docType: string,
    readonly status: string,
  ) {
    super(`The '${docType}' document is ${status}, so it cannot be written as a draft again.`)
    this.name = 'DocumentNotDraftableError'
  }
}

/**
 * A draft that takes the document's status on itself says it was approved when nobody approved it.
 * The line is quoted, because the writer has to be told which line claimed an approval the epic
 * never gave.
 *
 * @riviere-role domain-error
 */
export class DraftClaimsApprovalError extends Error {
  constructor(
    readonly docType: PlanningDocumentType,
    readonly claim: string,
  ) {
    super(
      `The '${docType}' draft declares its own approval with the line "${claim}". A document's status is recorded by the epic that owns it, so a draft that claims one is refused.`,
    )
    this.name = 'DraftClaimsApprovalError'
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
