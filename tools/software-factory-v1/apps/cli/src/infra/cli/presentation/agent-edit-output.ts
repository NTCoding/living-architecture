import type { AgentEditNoticeSnapshot } from '@software-factory/planning-published-language'

/** @riviere-role cli-output-formatter */
export function formatRecordedEditLine(notice: AgentEditNoticeSnapshot): string {
  return `Recorded ${notice.kind} edit ${notice.id} on ${notice.epicSlug} · ${notice.docType}: ${notice.summary}`
}
