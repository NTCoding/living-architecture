import type { ReactElement } from 'react'
import { Button } from '../../design-system/primitives'
import type { AppliedEdits } from './use-applied-edits'

/** @riviere-role ui-component */
export function AgentEditNotice({ edits, close }: Readonly<AppliedEdits>): ReactElement | null {
  if (edits.length === 0) {
    return null
  }
  return (
    <section
      aria-label="Changes of the agent"
      className="cad-panel flex items-center justify-between gap-6 px-4 py-3 text-body text-[var(--cad-ink)]"
    >
      <div className="min-w-0">
        <h2 className="font-semibold">The agent changed this document</h2>
        {edits.map((edit) => (
          <p key={edit.id}>{edit.summary}</p>
        ))}
      </div>
      <Button size="sm" onClick={close}>
        Close
      </Button>
    </section>
  )
}
