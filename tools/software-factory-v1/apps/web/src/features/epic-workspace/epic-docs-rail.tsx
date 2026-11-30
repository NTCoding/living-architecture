import {
  PLANNING_DOCUMENT_TYPES,
  type CommentThreadSnapshot,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
} from '@software-factory/planning-published-language'
import { ChevronLeft } from 'lucide-react'
import type { ReactElement } from 'react'

const DOC_META: Readonly<Record<PlanningDocumentType, string>> = {
  'problem-definition': '01 Problem',
  'solution-exploration': '02 Exploration',
  prd: '03 PRD.md',
  architecture: '04 Architecture',
  dogfooding: '05 Dogfooding',
  delivery: '06 Delivery',
}

function countOpenThreads(
  threads: readonly CommentThreadSnapshot[],
  docType: PlanningDocumentType,
): number {
  return threads.filter((thread) => thread.docType === docType && thread.status === 'open').length
}

function renderDocIndicator(
  openThreads: number,
  doc: PlanningDocumentSnapshot | undefined,
): ReactElement {
  if (openThreads > 0) {
    return (
      <span className="font-mono text-[10.5px] font-semibold text-[var(--cad-blue)]">
        {String(openThreads)}
      </span>
    )
  }
  if (doc?.status === 'approved') {
    return <span className="font-mono text-[10.5px] font-semibold text-[var(--cad-teal)]">✓</span>
  }
  return <span className="font-mono text-[10.5px] text-[var(--cad-ink-3)]">—</span>
}

/** @riviere-role ui-component */
export interface EpicDocsRailProps {
  readonly documents: readonly PlanningDocumentSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly activeDocType: PlanningDocumentType
  readonly onSelectDoc: (docType: PlanningDocumentType) => void
  readonly onCollapse: () => void
}

/** @riviere-role ui-component */
export function EpicDocsRail({
  documents,
  threads,
  activeDocType,
  onSelectDoc,
  onCollapse,
}: Readonly<EpicDocsRailProps>): ReactElement {
  return (
    <nav
      aria-label="Epic planning documents"
      className="w-[184px] shrink-0 overflow-hidden rounded-cad border border-white/95 bg-[var(--cad-glass-hi)] shadow-xs"
    >
      <div className="flex h-9 items-center justify-between border-b border-[var(--cad-line-soft)] pr-2 pl-3 font-mono text-[10px] font-semibold tracking-wider text-[var(--cad-ink-2)] uppercase">
        <span>Docs (6)</span>
        <button
          type="button"
          onClick={onCollapse}
          aria-label="Collapse docs rail"
          title="Collapse docs"
          className="grid h-[22px] w-[22px] cursor-pointer place-items-center rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] text-[var(--cad-ink-2)] hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue)]"
        >
          <ChevronLeft size={13} />
        </button>
      </div>

      <div>
        {PLANNING_DOCUMENT_TYPES.map((docType) => {
          const label = DOC_META[docType]
          const doc = documents.find((entry) => entry.docType === docType)
          const openThreads = countOpenThreads(threads, docType)
          const isSelected = docType === activeDocType
          const rowClasses = isSelected
            ? 'bg-[var(--cad-blue)]/8 text-[var(--cad-blue)] font-semibold'
            : 'text-[var(--cad-ink-2)] hover:bg-[var(--cad-paper)]/60 hover:text-[var(--cad-ink)]'

          return (
            <button
              key={docType}
              type="button"
              onClick={() => {
                onSelectDoc(docType)
              }}
              className={`flex w-full cursor-pointer items-center justify-between border-b border-[var(--cad-line-soft)] px-2.5 py-2 text-left text-[12px] whitespace-nowrap last:border-b-0 ${rowClasses}`}
            >
              <span>{label}</span>
              {renderDocIndicator(openThreads, doc)}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
