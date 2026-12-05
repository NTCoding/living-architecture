import type { ReactElement } from 'react'
import {
  StatusSignal,
  WORKING_INDICATOR_VARIANTS,
  WorkingIndicator,
  type WorkingIndicatorVariant,
} from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'

type WorkingIndicatorReviewState = 'CHOSEN' | 'WORTH KEEPING' | 'NEEDS WORK'

interface WorkingIndicatorShowcase {
  readonly ordinal: string
  readonly name: string
  readonly reviewState: WorkingIndicatorReviewState
  readonly movement: string
}

const REVIEW_STATE_TONES: Readonly<Record<WorkingIndicatorReviewState, SignalTone>> = {
  CHOSEN: 'cobalt',
  'WORTH KEEPING': 'teal',
  'NEEDS WORK': 'amber',
}

const WORKING_INDICATOR_SHOWCASES: Readonly<
  Record<WorkingIndicatorVariant, WorkingIndicatorShowcase>
> = {
  orbit: {
    ordinal: '01',
    name: 'Orbit',
    reviewState: 'NEEDS WORK',
    movement:
      'Three dots travel a tilted ellipse, shrinking as they pass behind and growing as they come forward.',
  },
  conveyor: {
    ordinal: '02',
    name: 'Conveyor',
    reviewState: 'NEEDS WORK',
    movement:
      'Parts run along the rail and each one lights amber the moment it crosses the work head.',
  },
  plotter: {
    ordinal: '03',
    name: 'Plotter',
    reviewState: 'WORTH KEEPING',
    movement: 'Lines draw themselves across the grid, hold for a beat, then clear and plot again.',
  },
  cube: {
    ordinal: '04',
    name: 'Cube',
    reviewState: 'CHOSEN',
    movement:
      'An isometric wireframe cube turns on its axis while one face fills as the turn completes.',
  },
  scan: {
    ordinal: '05',
    name: 'Scan',
    reviewState: 'WORTH KEEPING',
    movement: 'A hairline sweeps the full panel width with a soft glow behind it, edge to edge.',
  },
  'gear-train': {
    ordinal: '06',
    name: 'Gear Train',
    reviewState: 'NEEDS WORK',
    movement:
      'Two gears mesh and run in opposite directions, stepping tooth by tooth rather than gliding.',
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
        The six options the design review kept, each in the same blue panel the writing step uses,
        at real size. The cube is the chosen figure and the one the writing panel renders by
        default. At 100% zoom the motion has to read from a metre away, so compare the six, not the
        individual dots.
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
                {/* The option panel tints the canvas with 6% cobalt, which drops the approved
                    amber and teal text tones to 4.09:1 and 4.46:1. The verdict therefore carries
                    its own glass surface, like the EP-15 badge above, so the tones keep the
                    contrast they were approved for. */}
                <span className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 py-0.5">
                  <StatusSignal
                    label={showcase.reviewState}
                    tone={REVIEW_STATE_TONES[showcase.reviewState]}
                  />
                </span>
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
