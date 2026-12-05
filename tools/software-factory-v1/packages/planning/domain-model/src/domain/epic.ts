import {
  PLANNING_DOCUMENT_TYPES,
  type AgentEditKind,
  type AgentEditNoticeSnapshot,
  type AgentRequestJob,
  type AgentRequestSnapshot,
  type CommentThreadSnapshot,
  type DocumentStatus,
  type EpicSnapshot,
  type PlanningAuthorRole,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
  type PlanningQuestion,
  type PlanningQuestionAnswer,
  type PlanningStage,
  type PlanningStageQuestions,
  type TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { AgentEditNotice } from './agent-edit-notice'
import { AgentRequest } from './agent-request'
import { CommentThread, CommentThreadCollection } from './comment-thread'
import { PlanningDocument } from './planning-document'
import { PlanningProgress } from './planning-progress'
import { StageQuestions } from './stage-questions'
import {
  AgentEditNoticeNotFoundError,
  CommentThreadNotFoundError,
  DocumentNotDraftableError,
  InvalidStageTransitionError,
  PlanningDocumentNotFoundError,
  PlanningStageQuestionsNotFoundError,
} from './planning-errors'

/** @riviere-role aggregate */
export class Epic {
  private constructor(
    private snapshot: EpicSnapshot,
    private documents: readonly PlanningDocument[],
    private threads: readonly CommentThread[],
    private agentEdits: readonly AgentEditNotice[],
    private questions: readonly StageQuestions[],
    private agentRequests: readonly AgentRequest[],
    private modifiedDocumentExpectedRevisions: ReadonlyMap<PlanningDocumentType, string>,
    private readonly loadedRevision: string,
  ) {}

  static createNew(input: {
    readonly slug: string
    readonly code: string
    readonly title: string
    readonly summary: string
    readonly nowIso: string
  }): Epic {
    const documents = PLANNING_DOCUMENT_TYPES.map((docType) =>
      PlanningDocument.fromNewEpic({
        epicSlug: input.slug,
        docType,
        title: input.title,
        summary: input.summary,
        nowIso: input.nowIso,
      }),
    )
    return new Epic(
      {
        slug: input.slug,
        code: input.code,
        title: input.title,
        summary: input.summary,
        stage: 'problem-definition',
        archiveState: 'active',
        githubIssueNumbers: [],
        updatedAt: input.nowIso,
      },
      documents,
      [],
      [],
      [],
      [],
      new Map(),
      'new-epic',
    )
  }

  static rehydrate(input: {
    readonly epic: EpicSnapshot
    readonly documents: readonly PlanningDocumentSnapshot[]
    readonly threads: readonly CommentThreadSnapshot[]
    readonly agentEdits: readonly AgentEditNoticeSnapshot[]
    readonly questions: readonly PlanningStageQuestions[]
    readonly agentRequests: readonly AgentRequestSnapshot[]
    readonly loadedRevision: string
  }): Epic {
    return new Epic(
      input.epic,
      input.documents.map((doc) => PlanningDocument.fromSnapshot(doc)),
      input.threads.map((thread) => CommentThread.fromSnapshot(thread)),
      input.agentEdits.map((notice) => AgentEditNotice.fromSnapshot(notice)),
      input.questions.map((questions) => StageQuestions.fromSnapshot(questions)),
      input.agentRequests.map((request) => AgentRequest.fromSnapshot(request)),
      new Map(),
      input.loadedRevision,
    )
  }

  transitionTo(nextStage: PlanningStage, nowIso: string): void {
    PlanningProgress.fromSnapshots({
      stage: this.snapshot.stage,
      documents: [],
      questions: [],
    }).assertTransitionAllowed(nextStage, this.snapshot.archiveState)
    this.snapshot = { ...this.snapshot, stage: nextStage, updatedAt: nowIso }
  }

  approveDraft(nowIso: string): PlanningStage {
    const progress = PlanningProgress.fromSnapshots({
      stage: this.snapshot.stage,
      documents: this.toDocumentSnapshots(),
      questions: this.toQuestionSnapshots(),
    })
    const nextStage = progress.nextStageAfter(this.snapshot.archiveState)
    progress.requireDrafting()
    const openThreadCount = this.toThreadSnapshots().filter(
      (thread) => thread.status === 'open',
    ).length
    if (openThreadCount > 0) {
      throw new InvalidStageTransitionError(
        `Cannot approve stage '${this.snapshot.stage}' while ${String(openThreadCount)} comment thread(s) are open.`,
      )
    }
    const docType = progress.documentType()
    this.documents = this.documents.map((doc) =>
      doc.toSnapshot().docType === docType ? doc.approve(nowIso) : doc,
    )
    this.snapshot = { ...this.snapshot, stage: nextStage, updatedAt: nowIso }
    return nextStage
  }

  ship(nowIso: string): void {
    if (this.snapshot.stage !== 'planning-complete') {
      throw new InvalidStageTransitionError(
        `Cannot ship epic '${this.snapshot.slug}' while in stage '${this.snapshot.stage}'.`,
      )
    }
    this.snapshot = { ...this.snapshot, archiveState: 'shipped', updatedAt: nowIso }
  }

  writeDocument(input: {
    readonly docType: PlanningDocumentType
    readonly markdown: string
    readonly expectedRevision: string
    readonly status?: DocumentStatus
    readonly nowIso: string
  }): {
    readonly document: PlanningDocumentSnapshot
    readonly detachedThreadIds: readonly string[]
  } {
    const currentDoc = this.documents.find((doc) => doc.toSnapshot().docType === input.docType)
    if (currentDoc === undefined) {
      throw new PlanningDocumentNotFoundError(this.snapshot.slug, input.docType)
    }
    if (input.status === 'draft' && currentDoc.toSnapshot().status === 'approved') {
      throw new DocumentNotDraftableError(input.docType, currentDoc.toSnapshot().status)
    }
    const updatedDoc = currentDoc.writeNextRevision({
      markdown: input.markdown,
      expectedRevision: input.expectedRevision,
      ...(input.status === undefined ? {} : { status: input.status }),
      updatedAt: input.nowIso,
    })
    this.documents = this.documents.map((doc) =>
      doc.toSnapshot().docType === input.docType ? updatedDoc : doc,
    )
    if (!this.modifiedDocumentExpectedRevisions.has(input.docType)) {
      const nextRevisions = new Map(this.modifiedDocumentExpectedRevisions)
      nextRevisions.set(input.docType, input.expectedRevision)
      this.modifiedDocumentExpectedRevisions = nextRevisions
    }
    const { threads, detachedThreadIds } = CommentThreadCollection.fromThreads(
      this.threads,
    ).reconcileWithDocument({ document: updatedDoc.toSnapshot(), nowIso: input.nowIso })
    this.threads = threads
    this.snapshot = { ...this.snapshot, updatedAt: input.nowIso }
    return { document: updatedDoc.toSnapshot(), detachedThreadIds }
  }

  addCommentThread(input: {
    readonly docType: PlanningDocumentType
    readonly anchor: TextPassageAnchor
    readonly body: string
    readonly author: PlanningAuthorRole
    readonly threadId?: string
    readonly messageId?: string
    readonly nowIso: string
  }): CommentThreadSnapshot {
    if (!this.documents.some((doc) => doc.toSnapshot().docType === input.docType)) {
      throw new PlanningDocumentNotFoundError(this.snapshot.slug, input.docType)
    }
    const id = input.threadId ?? `T-${String(this.threads.length + 1).padStart(2, '0')}`
    const messageId = input.messageId ?? `m-${input.nowIso}-${String(this.threads.length + 1)}`
    const created = CommentThread.fromNewThread({
      id,
      epicSlug: this.snapshot.slug,
      docType: input.docType,
      anchor: input.anchor,
      messageId,
      author: input.author,
      body: input.body,
      nowIso: input.nowIso,
    })
    this.threads = [...this.threads, created]
    this.snapshot = { ...this.snapshot, updatedAt: input.nowIso }
    return created.toSnapshot()
  }

  replyToCommentThread(input: {
    readonly threadId: string
    readonly author: PlanningAuthorRole
    readonly body: string
    readonly messageId?: string
    readonly nowIso: string
  }): CommentThreadSnapshot {
    const current = this.requireThread(input.threadId)
    const currentSnapshot = current.toSnapshot()
    const updated = current.reply({
      messageId:
        input.messageId ?? `m-${String(currentSnapshot.messages.length + 1)}-${input.nowIso}`,
      author: input.author,
      body: input.body,
      nowIso: input.nowIso,
    })
    this.replaceThread(updated, input.nowIso)
    return updated.toSnapshot()
  }

  markCommentThreadRead(input: { readonly threadId: string }): {
    readonly thread: CommentThreadSnapshot
    readonly changed: boolean
  } {
    const current = this.requireThread(input.threadId)
    const marked = current.markRead()
    this.threads = this.threads.map((thread) => (thread === current ? marked : thread))
    return { thread: marked.toSnapshot(), changed: marked !== current }
  }

  resolveCommentThread(input: {
    readonly threadId: string
    readonly nowIso: string
  }): CommentThreadSnapshot {
    const updated = this.requireThread(input.threadId).resolve(input.nowIso)
    this.replaceThread(updated, input.nowIso)
    return updated.toSnapshot()
  }

  reopenCommentThread(input: {
    readonly threadId: string
    readonly nowIso: string
  }): CommentThreadSnapshot {
    const updated = this.requireThread(input.threadId).reopen(input.nowIso)
    this.replaceThread(updated, input.nowIso)
    return updated.toSnapshot()
  }

  recordAgentEdit(input: {
    readonly docType: PlanningDocumentType
    readonly kind: AgentEditKind
    readonly summary: string
    readonly noticeId?: string
    readonly threadId?: string
    readonly nowIso: string
  }): AgentEditNoticeSnapshot {
    if (!this.documents.some((doc) => doc.toSnapshot().docType === input.docType)) {
      throw new PlanningDocumentNotFoundError(this.snapshot.slug, input.docType)
    }
    const id = input.noticeId ?? `E-${String(this.agentEdits.length + 1).padStart(2, '0')}`
    const created = AgentEditNotice.fromNewNotice({
      id,
      epicSlug: this.snapshot.slug,
      docType: input.docType,
      kind: input.kind,
      summary: input.summary,
      ...(input.threadId === undefined ? {} : { threadId: input.threadId }),
      nowIso: input.nowIso,
    })
    this.agentEdits = [...this.agentEdits, created]
    this.snapshot = { ...this.snapshot, updatedAt: input.nowIso }
    return created.toSnapshot()
  }

  acknowledgeAgentEdit(input: { readonly noticeId: string }): AgentEditNoticeSnapshot {
    const current = this.agentEdits.find((notice) => notice.toSnapshot().id === input.noticeId)
    if (current === undefined) {
      throw new AgentEditNoticeNotFoundError(input.noticeId)
    }
    const updated = current.acknowledge()
    this.agentEdits = this.agentEdits.map((notice) =>
      notice.toSnapshot().id === input.noticeId ? updated : notice,
    )
    return updated.toSnapshot()
  }

  sendStageAnswers(input: {
    readonly stage: PlanningStage
    readonly answers: readonly PlanningQuestionAnswer[]
    readonly nowIso: string
  }): PlanningStageQuestions {
    const current = this.questions.find((candidate) => candidate.stage === input.stage)
    if (current === undefined) {
      throw new PlanningStageQuestionsNotFoundError(this.snapshot.slug, input.stage)
    }
    const answered = current.sendAnswers({ answers: input.answers, nowIso: input.nowIso })
    this.questions = this.questions.map((candidate) =>
      candidate.stage === answered.toSnapshot().stage ? answered : candidate,
    )
    this.snapshot = { ...this.snapshot, updatedAt: input.nowIso }
    return answered.toSnapshot()
  }

  publishStageQuestions(input: {
    readonly stage: PlanningStage
    readonly questions: readonly PlanningQuestion[]
    readonly nowIso: string
  }): PlanningStageQuestions {
    const next = StageQuestions.parsePublishedRound({
      epicSlug: this.snapshot.slug,
      stage: input.stage,
      questions: input.questions,
      nowIso: input.nowIso,
    })
    this.questions = this.questions.some((candidate) => candidate.stage === input.stage)
      ? this.questions.map((candidate) => (candidate.stage === input.stage ? next : candidate))
      : [...this.questions, next]
    this.snapshot = { ...this.snapshot, updatedAt: input.nowIso }
    return next.toSnapshot()
  }

  retireQuestionsForDocument(documentType: PlanningDocumentType): void {
    const progress = PlanningProgress.fromSnapshots({
      stage: this.snapshot.stage,
      documents: this.toDocumentSnapshots(),
      questions: this.toQuestionSnapshots(),
    })
    const stages = progress.stagesProducingDocument(documentType)
    this.questions = this.questions.filter((candidate) => !stages.includes(candidate.stage))
  }

  requestAgentWork(input: {
    readonly job: AgentRequestJob
    readonly stage: PlanningStage
  }): AgentRequestSnapshot {
    const existing = this.agentRequests.find((candidate) => candidate.matches(input))
    if (existing !== undefined) {
      return existing.toSnapshot()
    }
    const request = AgentRequest.fromEpicEvent(input)
    this.agentRequests = [...this.agentRequests, request]
    return request.toSnapshot()
  }

  completeAgentRequest(input: {
    readonly job: AgentRequestJob
    readonly stage: PlanningStage
  }): boolean {
    const remaining = this.agentRequests.filter((candidate) => !candidate.matches(input))
    if (remaining.length === this.agentRequests.length) {
      return false
    }
    this.agentRequests = remaining
    return true
  }

  linkGithubIssues(input: {
    readonly githubMilestone: string
    readonly githubIssueNumbers: readonly number[]
    readonly nowIso: string
  }): EpicSnapshot {
    this.snapshot = {
      ...this.snapshot,
      githubMilestone: input.githubMilestone,
      githubIssueNumbers: [...input.githubIssueNumbers],
      updatedAt: input.nowIso,
    }
    return this.snapshot
  }

  private requireThread(threadId: string): CommentThread {
    const current = this.threads.find((thread) => thread.toSnapshot().id === threadId)
    if (current === undefined) {
      throw new CommentThreadNotFoundError(threadId)
    }
    return current
  }

  private replaceThread(updated: CommentThread, nowIso: string): void {
    this.threads = this.threads.map((thread) =>
      thread.toSnapshot().id === updated.toSnapshot().id ? updated : thread,
    )
    this.snapshot = { ...this.snapshot, updatedAt: nowIso }
  }

  toSnapshot(): EpicSnapshot {
    return this.snapshot
  }

  toDocumentSnapshots(): readonly PlanningDocumentSnapshot[] {
    return this.documents.map((doc) => doc.toSnapshot())
  }

  toThreadSnapshots(): readonly CommentThreadSnapshot[] {
    return this.threads.map((thread) => thread.toSnapshot())
  }

  toAgentEditSnapshots(): readonly AgentEditNoticeSnapshot[] {
    return this.agentEdits.map((notice) => notice.toSnapshot())
  }

  toQuestionSnapshots(): readonly PlanningStageQuestions[] {
    return this.questions.map((questions) => questions.toSnapshot())
  }

  toAgentRequestSnapshots(): readonly AgentRequestSnapshot[] {
    return this.agentRequests.map((request) => request.toSnapshot())
  }

  pendingDocumentRevisions(): ReadonlyMap<PlanningDocumentType, string> {
    return this.modifiedDocumentExpectedRevisions
  }

  expectedRevision(): string {
    return this.loadedRevision
  }
}
