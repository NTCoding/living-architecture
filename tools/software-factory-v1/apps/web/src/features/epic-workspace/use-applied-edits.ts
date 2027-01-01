import type {
  AgentEditNoticeSnapshot,
  PlanningDocumentType,
} from '@software-factory/planning-published-language'
import { useEffect, useRef, useState } from 'react'

/** @riviere-role ui-state-hook */
export interface AppliedEdits {
  readonly edits: readonly AgentEditNoticeSnapshot[]
  readonly close: () => void
}

/**
 * The changes that the agent made since the person last saw the document. To open the document is
 * to see them, so they leave the inbox at once, and the page shows them until the person closes them.
 * @riviere-role ui-state-hook
 */
export function useAppliedEdits(
  agentEdits: readonly AgentEditNoticeSnapshot[],
  docType: PlanningDocumentType,
  onAcknowledgeEdit: (noticeId: string) => Promise<void>,
): AppliedEdits {
  const [edits, setEdits] = useState<readonly AgentEditNoticeSnapshot[]>([])
  const seenIdsRef = useRef(new Set<string>())

  useEffect(() => {
    const unseen = agentEdits.filter(
      (edit) =>
        edit.kind === 'applied' &&
        !edit.acknowledged &&
        edit.docType === docType &&
        !seenIdsRef.current.has(edit.id),
    )
    if (unseen.length === 0) {
      return
    }
    for (const edit of unseen) {
      seenIdsRef.current.add(edit.id)
      void onAcknowledgeEdit(edit.id).catch(() => undefined)
    }
    setEdits((current) => [...current, ...unseen])
  }, [agentEdits, docType, onAcknowledgeEdit])

  return {
    edits,
    close: () => {
      setEdits([])
    },
  }
}
