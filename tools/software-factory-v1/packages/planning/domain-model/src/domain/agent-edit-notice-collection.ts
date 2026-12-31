import type {
  AgentEditKind,
  AgentEditNoticeSnapshot,
  PlanningDocumentType,
} from '@software-factory/planning-published-language'
import { AgentEditNotice, AgentEditNoticeNotFoundError } from './agent-edit-notice'

/**
 * @riviere-role value-object
 * What the agent changed in the documents of one epic, or wants to change.
 */
export class AgentEditNoticeCollection {
  declare private readonly brand: 'AgentEditNoticeCollection'

  private constructor(private readonly notices: readonly AgentEditNotice[]) {}

  static fromSnapshots(snapshots: readonly AgentEditNoticeSnapshot[]): AgentEditNoticeCollection {
    return new AgentEditNoticeCollection(
      snapshots.map((snapshot) => AgentEditNotice.fromSnapshot(snapshot)),
    )
  }

  record(input: {
    readonly epicSlug: string
    readonly docType: PlanningDocumentType
    readonly kind: AgentEditKind
    readonly summary: string
    readonly noticeId?: string
    readonly threadId?: string
    readonly nowIso: string
  }): {
    readonly notices: AgentEditNoticeCollection
    readonly recorded: AgentEditNoticeSnapshot
  } {
    const recorded = AgentEditNotice.fromNewNotice({
      ...input,
      id: input.noticeId ?? `E-${String(this.notices.length + 1).padStart(2, '0')}`,
    })
    return {
      notices: new AgentEditNoticeCollection([...this.notices, recorded]),
      recorded: recorded.toSnapshot(),
    }
  }

  acknowledge(noticeId: string): {
    readonly notices: AgentEditNoticeCollection
    readonly acknowledged: AgentEditNoticeSnapshot
  } {
    const current = this.notices.find((notice) => notice.toSnapshot().id === noticeId)
    if (current === undefined) {
      throw new AgentEditNoticeNotFoundError(noticeId)
    }
    const acknowledged = current.acknowledge()
    return {
      notices: new AgentEditNoticeCollection(
        this.notices.map((notice) => (notice === current ? acknowledged : notice)),
      ),
      acknowledged: acknowledged.toSnapshot(),
    }
  }

  toSnapshots(): readonly AgentEditNoticeSnapshot[] {
    return this.notices.map((notice) => notice.toSnapshot())
  }
}
