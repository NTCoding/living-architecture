import type { ReactElement } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MockupChrome } from './mockup-chrome'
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
      <MockupChrome
        path="/__mockups/all-stages"
        paramName="stage"
        activeValue={String(stage)}
        links={STAGE_NUMBERS.map((ordinal) => ({
          value: String(ordinal),
          label: String(ordinal),
        }))}
      />
      <div className="flex items-center gap-2.5">
        <MockupEpicBadge />
        <h1 className="m-0 font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
          Software Factory UX
        </h1>
      </div>

      <StageMockupCatalogue stage={stage} />
      <StageThread stage={stage} open={searchParams.get('comment') === 'open'} />
    </section>
  )
}
