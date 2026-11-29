import {
  PLANNING_DOCUMENT_TYPES,
  type CommentThreadSnapshot,
  type DocumentStatus,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
} from '@software-factory/planning-published-language'
import { Fragment, type ReactElement } from 'react'
import { GlassPanel, StatusSignal } from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'

const DOC_META: Readonly<
  Record<PlanningDocumentType, { readonly code: string; readonly label: string }>
> = {
  'problem-definition': { code: '01', label: 'Problem Definition' },
  'solution-exploration': { code: '02', label: 'Solution Exploration' },
  prd: { code: '03', label: 'PRD' },
  architecture: { code: '04', label: 'Architecture' },
  dogfooding: { code: '05', label: 'Dogfooding' },
  delivery: { code: '06', label: 'Delivery Plan' },
}

function resolveDocStatusTone(status: DocumentStatus): SignalTone {
  if (status === 'approved') {
    return 'teal'
  }
  if (status === 'in-review') {
    return 'amber'
  }
  return 'neutral'
}

function countOpenThreads(
  threads: readonly CommentThreadSnapshot[],
  docType: PlanningDocumentType,
): number {
  return threads.filter(
    (thread) => thread.docType === docType && thread.status === 'open',
  ).length
}

/** @riviere-role ui-component */
export interface EpicDocsRailProps {
  readonly documents: readonly PlanningDocumentSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly activeDocType: PlanningDocumentType
  readonly onSelectDoc: (docType: PlanningDocumentType) => void
}

/** @riviere-role ui-component */
export function EpicDocsRail({
  documents,
  threads,
  activeDocType,
  onSelectDoc,
}: Readonly<EpicDocsRailProps>): ReactElement {
  return (
    <nav aria-label="Epic planning documents" className="lg:col-span-3">
      <GlassPanel elevated padding="sm">
        <div className="space-y-1.5">
          <div className="font-[var(--cad-font-mono)] text-[10px] font-semibold text-[var(--cad-ink-3)] uppercase">
            6 Canonical Docs
          </div>
          {PLANNING_DOCUMENT_TYPES.map((docType) => {
            const meta = DOC_META[docType]
            const doc = documents.find((entry) => entry.docType === docType)
            const openThreads = countOpenThreads(threads, docType)
            const isSelected = docType === activeDocType
            return (
              <button
                key={docType}
                type="button"
                onClick={() => {
                  onSelectDoc(docType)
                }}
                className={
                  isSelected
                    ? 'flex w-full cursor-pointer flex-col gap-1 rounded-cad border border-[var(--cad-blue)] bg-[var(--cad-blue)]/10 px-2.5 py-2 text-left'
                    : 'flex w-full cursor-pointer flex-col gap-1 rounded-cad border border-[var(--cad-line)] bg-white/70 px-2.5 py-2 text-left hover:border-[var(--cad-blue)]'
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-[var(--cad-font-mono)] text-[11px] font-semibold text-[var(--cad-ink)]">
                    {meta.code} · {meta.label}
                  </span>
                  {openThreads > 0 ? (
                    <span className="rounded-cad bg-[var(--cad-blue)]/15 px-1.5 py-0.5 font-[var(--cad-font-mono)] text-[9px] font-semibold text-[var(--cad-blue)]">
                      {String(openThreads)}
                    </span>
                  ) : (
                    <Fragment />
                  )}
                </div>
                {doc ? (
                  <div className="flex items-center justify-between">
                    <StatusSignal
                      label={doc.status.toUpperCase()}
                      tone={resolveDocStatusTone(doc.status)}
                    />
                    <span className="font-[var(--cad-font-mono)] text-[9px] text-[var(--cad-ink-3)]">
                      {doc.revision}
                    </span>
                  </div>
                ) : (
                  <Fragment />
                )}
              </button>
            )
          })}
        </div>
      </GlassPanel>
    </nav>
  )
}
