import type { ReactElement } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { StageMockupCatalogue, StageThread } from './stage-mockup-catalogue'
import { MockupEpicBadge } from './mockup-workspace-shell'

const STAGE_NUMBERS = [2, 3, 4, 5, 6, 7, 8, 9, 10]

function parseStage(raw: string | null): number {
  const parsed = Number(raw)
  return STAGE_NUMBERS.find((candidate) => candidate === parsed) ?? 2
}

/** @riviere-role ui-page */
export function AllStagesMockupsPage(): ReactElement {
  const [searchParams] = useSearchParams()
  const stage = parseStage(searchParams.get('stage'))

  return (
    <section aria-label="All stages mockups" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <MockupEpicBadge />
          <h1 className="m-0 font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
            Software Factory UX
          </h1>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[9.5px] tracking-wider text-[var(--cad-ink-3)] uppercase">
            Stage
          </span>
          {STAGE_NUMBERS.map((ordinal) => (
            <Link
              key={ordinal}
              to={`/__mockups/all-stages?stage=${String(ordinal)}`}
              title={`Stage ${String(ordinal)}`}
              className={`grid h-5 w-5 place-items-center rounded-cad border font-mono text-[10px] no-underline ${
                ordinal === stage
                  ? 'border-[var(--cad-blue)] bg-[var(--cad-blue)] font-semibold text-white'
                  : 'border-[var(--cad-line)] text-[var(--cad-ink-2)] hover:border-[var(--cad-blue)]'
              }`}
            >
              {ordinal}
            </Link>
          ))}
        </div>
      </div>

      <StageMockupCatalogue stage={stage} />
      <StageThread stage={stage} open={searchParams.get('comment') === 'open'} />
    </section>
  )
}
