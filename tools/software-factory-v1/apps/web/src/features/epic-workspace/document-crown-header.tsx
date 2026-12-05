import { useState, type ReactElement } from 'react'
import { AgentSyncControl, Button, type AgentSyncState } from '../../design-system/primitives'
import type { DocumentHeading } from './document-outline'

const OUTLINE_LEVEL_STEP = 12

/** @riviere-role ui-component */
export interface DocumentCrownHeaderProps {
  readonly stageLabel: string
  readonly approved: boolean
  readonly crownTitle: string
  readonly fileName: string
  readonly showDraftNotice: boolean
  readonly syncState: AgentSyncState
  readonly wide: boolean
  readonly outline: readonly DocumentHeading[]
  readonly onNotify: () => void
  readonly onRevealHeading: (headingIndex: number) => void
}

/** @riviere-role ui-component */
export function documentWidthClass(wide: boolean): string {
  return wide ? 'w-full' : 'cad-prose-measure mx-auto'
}

function outlineIndent(heading: DocumentHeading, topLevel: number): string {
  return `${String((heading.level - topLevel) * OUTLINE_LEVEL_STEP)}px`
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
  outline,
  onNotify,
  onRevealHeading,
}: Readonly<DocumentCrownHeaderProps>): ReactElement {
  const [outlineOpen, setOutlineOpen] = useState(true)
  const topLevel = outline.reduce(
    (lowest, heading) => Math.min(lowest, heading.level),
    Number.POSITIVE_INFINITY,
  )

  return (
    <header className="cad-read-crown-head px-8 py-6">
      <div className={documentWidthClass(wide)}>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="font-mono text-[11px] font-semibold tracking-wider text-[var(--cad-navy-blue-ink)] uppercase">
            {`${stageLabel} · ${approved ? 'Approved' : 'Draft'}`}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {outline.length === 0 ? null : (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                aria-expanded={outlineOpen}
                aria-controls="draft-outline"
                onClick={() => {
                  setOutlineOpen(!outlineOpen)
                }}
              >
                Outline
              </Button>
            )}
            <AgentSyncControl dark state={syncState} onNotify={onNotify} />
          </div>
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
        {outline.length === 0 || !outlineOpen ? null : (
          <nav
            id="draft-outline"
            aria-label="Draft outline"
            className="mt-3 flex flex-col items-start gap-1 border-t border-[var(--cad-navy-border)] pt-2"
          >
            {outline.map((heading, headingIndex) => (
              <button
                key={`${String(headingIndex)}-${heading.title}`}
                type="button"
                onClick={() => {
                  onRevealHeading(headingIndex)
                }}
                style={{ paddingLeft: outlineIndent(heading, topLevel) }}
                className="cursor-pointer border-0 bg-transparent p-0 text-left font-mono text-[11px] leading-snug text-[var(--cad-navy-ink)] hover:text-[var(--cad-navy-blue-ink)]"
              >
                {heading.title}
              </button>
            ))}
          </nav>
        )}
      </div>
    </header>
  )
}
