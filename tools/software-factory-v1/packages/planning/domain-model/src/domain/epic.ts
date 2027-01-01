import {
  PLANNING_DOCUMENT_TYPES,
  type AgentEditKind,
  type AgentEditNoticeSnapshot,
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
import { AgentEditNoticeCollection } from './agent-edit-notice-collection'
import { AgentRequestCollection } from './agent-request-collection'
import { CommentThread } from './comment-thread'
import { CommentThreadCollection } from './comment-thread-collection'
import { DeliveryPlan } from './delivery-plan'
import { EpicGitHubMilestone } from './epic-github-milestone'
import {
  DocumentNotDraftableError,
  PlanningDocument,
  PlanningDocumentNotFoundError,
} from './planning-document'
import { InvalidStageTransitionError, PlanningProgress } from './planning-progress'
import { StageQuestionsCollection } from './stage-questions-collection'

/** @riviere-role aggregate */
export class Epic {
  private constructor(
    private snapshot: EpicSnapshot,
    private documents: readonly PlanningDocument[],
    private threads: CommentThreadCollection,
    private agentEdits: AgentEditNoticeCollection,
    private questions: StageQuestionsCollection,
    private agentRequests: AgentRequestCollection,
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
      CommentThreadCollection.fromSnapshots([]),
      AgentEditNoticeCollection.fromSnapshots([]),
      StageQuestionsCollection.fromSnapshots(input.slug, []),
      AgentRequestCollection.fromSnapshots([]),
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
      CommentThreadCollection.fromSnapshots(input.threads),
      AgentEditNoticeCollection.fromSnapshots(input.agentEdits),
      StageQuestionsCollection.fromSnapshots(input.epic.slug, input.questions),
      AgentRequestCollection.fromSnapshots(input.agentRequests),
      new Map(),
      input.loadedRevision,
    )
  }

  /**
   * Takes the epic back to an earlier stage. The documents of that stage and of every stage after it
   * were approved on what is about to change, so each of them needs your approval again.
   */
  returnToStage(input: { readonly stage: PlanningStage; readonly nowIso: string }): void {
    this.progress().requireEarlierStage(input.stage, this.snapshot.archiveState)
    this.snapshot = { ...this.snapshot, stage: input.stage, updatedAt: input.nowIso }
    const reopened = this.progress().documentTypesFromHere()
    this.documents = this.documents.map((document) =>
      reopened.includes(document.docType) ? document.reopen(input.nowIso) : document,
    )
    this.agentRequests = this.agentRequests.withoutStageWork()
  }

  /**
   * Approves the document of the stage as the person read it. A stage without a document has no
   * revision to read.
   */
  approveDraft(input: {
    readonly readRevision?: string | undefined
    readonly nowIso: string
  }): PlanningStage {
    const progress = this.progress()
    const nextStage = progress.nextStageAfter(this.snapshot.archiveState)
    progress.requireDrafting()
    const openCommentCount = this.threads.openCount()
    if (openCommentCount > 0) {
      throw new InvalidStageTransitionError(
        openCommentCount === 1
          ? 'There is 1 open comment. Resolve it before you approve.'
          : `There are ${String(openCommentCount)} open comments. Resolve them before you approve.`,
      )
    }
    const docType = progress.documentType()
    this.documents = this.documents.map((doc) =>
      doc.docType === docType
        ? doc.approve({ readRevision: input.readRevision, updatedAt: input.nowIso })
        : doc,
    )
    this.snapshot = { ...this.snapshot, stage: nextStage, updatedAt: input.nowIso }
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
    const currentDoc = this.requireDocument(input.docType)
    if (input.status === 'draft' && currentDoc.toSnapshot().status === 'approved') {
      throw new DocumentNotDraftableError(input.docType, currentDoc.toSnapshot().status)
    }
    const updatedDoc = currentDoc.writeNextRevision({
      markdown: input.markdown,
      expectedRevision: input.expectedRevision,
      ...(input.status === undefined ? {} : { status: input.status }),
      updatedAt: input.nowIso,
    })
    this.documents = this.documents.map((doc) => (doc.docType === input.docType ? updatedDoc : doc))
    if (!this.modifiedDocumentExpectedRevisions.has(input.docType)) {
      const nextRevisions = new Map(this.modifiedDocumentExpectedRevisions)
      nextRevisions.set(input.docType, input.expectedRevision)
      this.modifiedDocumentExpectedRevisions = nextRevisions
    }
    const { threads, detachedThreadIds } = this.threads.reconcileWithDocument({
      document: updatedDoc.toSnapshot(),
      nowIso: input.nowIso,
    })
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
    this.requireDocument(input.docType)
    const id = input.threadId ?? `T-${String(this.threads.nextOrdinal()).padStart(2, '0')}`
    const messageId = input.messageId ?? `m-${input.nowIso}-${String(this.threads.nextOrdinal())}`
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
    this.threads = this.threads.add(created)
    this.snapshot = { ...this.snapshot, updatedAt: input.nowIso }
    return created.toSnapshot()
  }

  /** Adds a reply to a thread. A person can still write in a resolved thread, but the agent can't. */
  replyToCommentThread(input: {
    readonly threadId: string
    readonly author: PlanningAuthorRole
    readonly body: string
    readonly messageId?: string
    readonly nowIso: string
  }): CommentThreadSnapshot {
    const current =
      input.author === 'agent'
        ? this.threads.openWithId(input.threadId)
        : this.threads.withId(input.threadId)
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
    const current = this.threads.withId(input.threadId)
    const marked = current.markRead()
    this.threads = this.threads.replace(marked)
    return { thread: marked.toSnapshot(), changed: marked !== current }
  }

  resolveCommentThread(input: {
    readonly threadId: string
    readonly nowIso: string
  }): CommentThreadSnapshot {
    const updated = this.threads.withId(input.threadId).resolve(input.nowIso)
    this.replaceThread(updated, input.nowIso)
    return updated.toSnapshot()
  }

  reopenCommentThread(input: {
    readonly threadId: string
    readonly nowIso: string
  }): CommentThreadSnapshot {
    const updated = this.threads.withId(input.threadId).reopen(input.nowIso)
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
    this.requireDocument(input.docType)
    const { notices, recorded } = this.agentEdits.record({
      ...input,
      epicSlug: this.snapshot.slug,
    })
    this.agentEdits = notices
    this.snapshot = { ...this.snapshot, updatedAt: input.nowIso }
    return recorded
  }

  /** Changes one passage of the draft a comment is on, and tells the person the agent changed it. */
  changeCommentedPassage(input: {
    readonly threadId: string
    readonly passage: string
    readonly replacement: string
    readonly nowIso: string
  }): AgentEditNoticeSnapshot {
    const { docType } = this.threads.openWithId(input.threadId).toSnapshot()
    const document = this.requireDocument(docType)
    this.writeDocument({
      docType,
      markdown: document.markdownWithPassageReplaced(input),
      expectedRevision: document.toSnapshot().revision,
      nowIso: input.nowIso,
    })
    return this.recordAgentEdit({
      docType,
      kind: 'applied',
      summary: `The agent changed this document for comment ${input.threadId}.`,
      threadId: input.threadId,
      nowIso: input.nowIso,
    })
  }

  acknowledgeAgentEdit(input: { readonly noticeId: string }): AgentEditNoticeSnapshot {
    const { notices, acknowledged } = this.agentEdits.acknowledge(input.noticeId)
    this.agentEdits = notices
    return acknowledged
  }

  sendStageAnswers(input: {
    readonly stage: PlanningStage
    readonly answers: readonly PlanningQuestionAnswer[]
    readonly nowIso: string
  }): PlanningStageQuestions {
    this.questions = this.questions.sendAnswers(input)
    this.snapshot = { ...this.snapshot, updatedAt: input.nowIso }
    return this.questions.forStage(input.stage).toSnapshot()
  }

  publishStageQuestions(input: {
    readonly stage: PlanningStage
    readonly questions: readonly PlanningQuestion[]
    readonly nowIso: string
  }): PlanningStageQuestions {
    this.questions = this.questions.publish(input)
    this.snapshot = { ...this.snapshot, updatedAt: input.nowIso }
    return this.questions.forStage(input.stage).toSnapshot()
  }

  retireQuestionsForDocument(documentType: PlanningDocumentType): void {
    const progress = this.progress()
    this.questions = this.questions.withoutStages(progress.stagesProducingDocument(documentType))
  }

  requestAgentWork(work: AgentRequestSnapshot): AgentRequestSnapshot {
    this.agentRequests = this.agentRequests.with(work)
    return work
  }

  completeAgentRequest(work: AgentRequestSnapshot): boolean {
    const requested = this.agentRequests.includes(work)
    this.agentRequests = this.agentRequests.without(work)
    return requested
  }

  /** Asks the agent for the work the epic's stage waits on, if the stage waits on the agent. */
  requestStageWork(): void {
    const phase = this.progress().phase()
    if (phase?.status === 'preparing' && phase.waitingOn === 'agent') {
      this.requestAgentWork({ job: 'stage-moved', stage: this.snapshot.stage })
    }
  }

  /**
   * Writes the number of a deliverable's GitHub issue beside the deliverable in the delivery plan.
   * The last number is the end of the work the stage asked the agent for.
   */
  recordDeliverableIssue(input: {
    readonly deliverableCode: string
    readonly issueNumber: number
    readonly nowIso: string
  }): void {
    const { stage } = this.snapshot
    if (stage !== 'task-creation') {
      throw new InvalidStageTransitionError(
        `Epic '${this.snapshot.slug}' is at stage '${stage}', which creates no GitHub issues.`,
      )
    }
    const delivery = this.requireDocument('delivery').toSnapshot()
    this.writeDocument({
      docType: 'delivery',
      markdown: DeliveryPlan.fromMarkdown(delivery.markdown).withIssue(input).toString(),
      expectedRevision: delivery.revision,
      nowIso: input.nowIso,
    })
    this.snapshot = {
      ...this.snapshot,
      githubMilestone: EpicGitHubMilestone.fromEpic(this.snapshot).title,
      githubIssueNumbers: [...this.snapshot.githubIssueNumbers, input.issueNumber],
    }
    if (this.progress().phase()?.status === 'drafting') {
      this.completeAgentRequest({ job: 'stage-moved', stage })
    }
  }

  private progress(): PlanningProgress {
    return PlanningProgress.fromSnapshots({
      stage: this.snapshot.stage,
      documents: this.toDocumentSnapshots(),
      questions: this.toQuestionSnapshots(),
    })
  }

  private requireDocument(docType: PlanningDocumentType): PlanningDocument {
    const document = this.documents.find((candidate) => candidate.docType === docType)
    if (document === undefined) {
      throw new PlanningDocumentNotFoundError(this.snapshot.slug, docType)
    }
    return document
  }

  private replaceThread(updated: CommentThread, nowIso: string): void {
    this.threads = this.threads.replace(updated)
    this.snapshot = { ...this.snapshot, updatedAt: nowIso }
  }

  toSnapshot(): EpicSnapshot {
    return this.snapshot
  }

  toDocumentSnapshots(): readonly PlanningDocumentSnapshot[] {
    return this.documents.map((doc) => doc.toSnapshot())
  }

  toThreadSnapshots(): readonly CommentThreadSnapshot[] {
    return this.threads.toSnapshots()
  }

  toAgentEditSnapshots(): readonly AgentEditNoticeSnapshot[] {
    return this.agentEdits.toSnapshots()
  }

  toQuestionSnapshots(): readonly PlanningStageQuestions[] {
    return this.questions.toSnapshots()
  }

  toAgentRequestSnapshots(): readonly AgentRequestSnapshot[] {
    return this.agentRequests.toSnapshots()
  }

  pendingDocumentRevisions(): ReadonlyMap<PlanningDocumentType, string> {
    return this.modifiedDocumentExpectedRevisions
  }

  expectedRevision(): string {
    return this.loadedRevision
  }
}
