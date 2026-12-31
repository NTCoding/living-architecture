import type {
  AgentEditKind,
  AgentEditNoticeSnapshot,
  PlanningDocumentType,
} from '@software-factory/planning-published-language'

/** @riviere-role domain-error */
export class AgentEditNoticeNotFoundError extends Error {
  constructor(noticeId: string) {
    super(`Agent edit notice '${noticeId}' was not found.`)
    this.name = 'AgentEditNoticeNotFoundError'
  }
}

/** @riviere-role value-object */
export class AgentEditNotice {
  declare private readonly brand: 'AgentEditNotice'

  private constructor(readonly snapshot: AgentEditNoticeSnapshot) {}

  static fromSnapshot(snapshot: AgentEditNoticeSnapshot): AgentEditNotice {
    return new AgentEditNotice(snapshot)
  }

  static fromNewNotice(input: {
    readonly id: string
    readonly epicSlug: string
    readonly docType: PlanningDocumentType
    readonly kind: AgentEditKind
    readonly summary: string
    readonly threadId?: string
    readonly nowIso: string
  }): AgentEditNotice {
    return new AgentEditNotice({
      id: input.id,
      epicSlug: input.epicSlug,
      docType: input.docType,
      kind: input.kind,
      summary: input.summary,
      ...(input.threadId === undefined ? {} : { threadId: input.threadId }),
      createdAt: input.nowIso,
      acknowledged: false,
    })
  }

  acknowledge(): AgentEditNotice {
    if (this.snapshot.acknowledged) {
      return this
    }
    return new AgentEditNotice({
      ...this.snapshot,
      acknowledged: true,
    })
  }

  toSnapshot(): AgentEditNoticeSnapshot {
    return this.snapshot
  }
}
