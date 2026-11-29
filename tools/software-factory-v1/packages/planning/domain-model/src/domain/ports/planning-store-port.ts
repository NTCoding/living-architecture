import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  EpicSnapshot,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  WritePlanningDocumentStoreInput,
  WritePlanningDocumentStoreResult,
} from '@software-factory/planning-published-language'

/**
 * @riviere-role domain-port
 * @riviere-role-justification Pluggable persistence boundary supporting InMemory, LocalStorage, and Git-filesystem storage implementations behind one browser-safe contract.
 */
export interface PlanningStorePort {
  listEpics(): Promise<readonly EpicSnapshot[]>
  getEpic(slug: string): Promise<EpicSnapshot | null>
  saveEpic(epic: EpicSnapshot): Promise<void>
  readDocument(
    slug: string,
    docType: PlanningDocumentType,
  ): Promise<PlanningDocumentSnapshot | null>
  createDocument(document: PlanningDocumentSnapshot): Promise<void>
  writeDocument(input: WritePlanningDocumentStoreInput): Promise<WritePlanningDocumentStoreResult>
  listThreads(
    slug: string,
    docType?: PlanningDocumentType,
  ): Promise<readonly CommentThreadSnapshot[]>
  saveThread(thread: CommentThreadSnapshot): Promise<void>
  listAgentEdits(
    slug: string,
    docType?: PlanningDocumentType,
  ): Promise<readonly AgentEditNoticeSnapshot[]>
  saveAgentEdit(notice: AgentEditNoticeSnapshot): Promise<void>
}
