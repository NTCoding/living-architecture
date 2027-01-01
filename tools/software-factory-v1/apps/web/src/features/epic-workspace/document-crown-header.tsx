import type { ReactElement } from 'react'
import { AgentSyncControl, type AgentSyncState } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface DocumentCrownHeaderProps {
  readonly stageLabel: string
  readonly approved: boolean
  readonly crownTitle: string
  readonly fileName: string
  readonly showDraftNotice: boolean
  readonly syncState: AgentSyncState
  readonly wide: boolean
  readonly onNotify: () => void
}

/** @riviere-role ui-component */
export function documentWidthClass(wide: boolean): string {
  return wide ? 'w-full' : 'cad-prose-measure mx-auto'
}

/** @riviere-role ui-component */
export function DocumentCrownHeader({
  stageLabel,
  approved,
  crownTitle,
  fileName,
  showDraftNotice,
  syncState,
  wide,
  onNotify,
}: Readonly<DocumentCrownHeaderProps>): ReactElement {
  return (
    <header className="cad-read-crown-head px-8 py-6">
      <div className={documentWidthClass(wide)}>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="font-mono text-[11px] font-semibold tracking-wider text-[var(--cad-navy-blue-ink)] uppercase">
            {`${stageLabel} · ${approved ? 'Approved' : 'Draft'}`}
          </div>
          <AgentSyncControl dark state={syncState} onNotify={onNotify} />
        </div>
        <h2 className="cad-type-o3-h1 m-0 mt-2 text-[var(--cad-navy-ink)]">{crownTitle}</h2>
        <p className="m-0 mt-2 font-mono text-[11px] text-[var(--cad-navy-muted-hi)]">
          {`${fileName} · ${approved ? 'approved' : 'editable prose'}`}
        </p>
        {showDraftNotice ? (
          <p className="m-0 mt-1.5 text-[12.5px] leading-snug text-[var(--cad-navy-muted-hi)]">
            This draft was composed by an agent based on the responses you provided in the
            questionnaire.
          </p>
        ) : null}
      </div>
    </header>
  )
}
