import type { ReactElement } from 'react'
import {
  WORKING_INDICATOR_VARIANTS,
  WorkingIndicator,
  type WorkingIndicatorVariant,
} from '../../design-system/primitives'

interface WorkingIndicatorShowcase {
  readonly ordinal: string
  readonly name: string
  readonly movement: string
}

const WORKING_INDICATOR_SHOWCASES: Readonly<
  Record<WorkingIndicatorVariant, WorkingIndicatorShowcase>
> = {
  orbit: {
    ordinal: '01',
    name: 'Orbit',
    movement: 'Three dots travel a tilted ellipse, shrinking as they pass behind and growing as they come forward.',
  },
  lathe: {
    ordinal: '02',
    name: 'Lathe',
    movement: 'A wireframe part turns on the axis while the cutting head closes in and throws sparks at the cut.',
  },
  conveyor: {
    ordinal: '03',
    name: 'Conveyor',
    movement: 'Parts run along the rail and each one lights amber the moment it crosses the work head.',
  },
  mercury: {
    ordinal: '04',
    name: 'Mercury',
    movement: 'A liquid metal blob rolls and stretches, edges never settling into a hard shape.',
  },
  plotter: {
    ordinal: '05',
    name: 'Plotter',
    movement: 'Lines draw themselves across the grid, hold for a beat, then clear and plot again.',
  },
  cube: {
    ordinal: '06',
    name: 'Cube',
    movement: 'An isometric wireframe cube turns on its axis while one face fills as the turn completes.',
  },
  scan: {
    ordinal: '07',
    name: 'Scan',
    movement: 'A hairline sweeps the full panel width with a soft glow behind it, edge to edge.',
  },
  'gear-train': {
    ordinal: '08',
    name: 'Gear Train',
    movement: 'Two gears mesh and run in opposite directions, stepping tooth by tooth rather than gliding.',
  },
}

/** @riviere-role ui-page */
export function WorkingIndicatorMockupsPage(): ReactElement {
  return (
    <section aria-label="Working indicator mockups" className="space-y-3">
      <div className="flex items-center gap-2.5">
        <span className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--cad-navy)]">
          EP-15
        </span>
        <h1 className="m-0 font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
          Working indicator options
        </h1>
      </div>

      <p className="m-0 max-w-[680px] text-[12.5px] leading-relaxed text-[var(--cad-ink)]">
        Eight options for the panel that appears while an agent writes. Each one sits in the same
        blue panel the writing step uses, at real size. At 100% zoom the motion has to read from a
        metre away, so compare the eight, not the individual dots.
      </p>

      <div className="grid grid-cols-2 gap-3">
        {WORKING_INDICATOR_VARIANTS.map((variant) => {
          const showcase = WORKING_INDICATOR_SHOWCASES[variant]
          return (
            <article
              key={variant}
              aria-label={`Option ${showcase.ordinal} ${showcase.name}`}
              className="rounded-cad border border-[var(--cad-blue)]/40 bg-[var(--cad-blue)]/6 p-3"
            >
              <div className="mb-2 flex items-baseline gap-2">
                <span className="font-mono text-[26px] leading-none font-semibold text-[var(--cad-blue-ink)]">
                  {showcase.ordinal}
                </span>
                <h2 className="m-0 font-head text-[15px] font-bold text-[var(--cad-ink)]">
                  {showcase.name}
                </h2>
              </div>
              <WorkingIndicator variant={variant} label="Writing the draft" />
              <p className="m-0 mt-2 text-[12px] leading-relaxed text-[var(--cad-ink)]">
                {showcase.movement}
              </p>
            </article>
          )
        })}
      </div>
    </section>
  )
}
