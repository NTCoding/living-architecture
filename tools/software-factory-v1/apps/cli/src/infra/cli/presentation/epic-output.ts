import type { EpicSummary } from '@software-factory/planning-published-language'

/** @riviere-role cli-output-formatter */
export function formatEpicStatusLines(epics: readonly EpicSummary[]): string {
  if (epics.length === 0) {
    return 'No epics found.'
  }
  return epics
    .map(
      (epic) =>
        `${epic.slug} · ${epic.code} · ${epic.stage} · ${epic.archiveState} · ${String(epic.openThreadCount)} open threads · ${String(epic.unreadAgentEditCount)} unread edits`,
    )
    .join('\n')
}
