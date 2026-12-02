import type { ReactElement } from 'react'
import {
  ProblemDefinitionWorkspaceFrame,
  type SubmittedAnswerItem,
} from './problem-definition-workspace-frame'
import {
  WorkingCadSurface,
  workingCadTreatments,
  type WorkingCadTreatment,
} from './working-cad-surfaces'

const SUBMITTED_PROBLEM_ANSWERS: readonly SubmittedAnswerItem[] = [
  {
    code: 'Q1',
    shortLabel: 'Who',
    question: 'Who has the problem?',
    answer: 'The solo maintainer running this repository alongside AI coding agents.',
  },
  {
    code: 'Q2',
    shortLabel: 'What',
    question: 'What is the problem?',
    answer:
      'Six epics run concurrently and each stage marker lives inside a file only a CLI command can inspect. Nothing shows which epic is waiting on me.',
  },
  {
    code: 'Q3',
    shortLabel: 'Where & when',
    question: 'Where and when does it happen?',
    answer: 'At my desk each morning after overnight agent runs finish.',
  },
  {
    code: 'Q4',
    shortLabel: 'Why',
    question: 'Why does it matter?',
    answer:
      'Blocked epics sit idle for hours while I manually poll each folder instead of reviewing decisions.',
  },
]

interface WorkingCadShowcase {
  readonly ordinal: string
  readonly name: string
  readonly summary: string
  readonly motion: string
  readonly continuity: string
  readonly surface: string
}

const WORKING_CAD_SHOWCASES: Readonly<Record<WorkingCadTreatment, WorkingCadShowcase>> = {
  'blueprint-scanner': {
    ordinal: '01',
    name: 'Blueprint Laser Scanner',
    summary:
      'Your 4 submitted answers stay locked in place while a luminous cobalt optical laser sweeps continuously across the drafting grid, reading each answer in sequence.',
    motion: 'Continuous optical scanline',
    continuity: 'Answers stay visible',
    surface: 'Locked blueprint sheet',
  },
  'isometric-blueprint': {
    ordinal: '02',
    name: 'Isometric CAD Synthesis Chamber',
    summary:
      'A dark smoked-navy CAD viewport where your 4 answer nodes stream signal pulses along 45° traces into a floating isometric wireframe prism plotting the draft.',
    motion: 'Circuit traces & floating prism',
    continuity: 'Expandable Round 1 tray',
    surface: 'Navy optical chamber',
  },
  'liquid-crystallise': {
    ordinal: '03',
    name: 'Liquid Glass Crystallisation',
    summary:
      'The real Problem Definition section headings appear immediately over translucent frosted-glass lines as a diagonal caustic light wave ripples across them beside a floating liquid-lens capsule.',
    motion: 'Diagonal caustic sheen & lens',
    continuity: 'Target document skeleton',
    surface: 'Frosted glass spec sheet',
  },
  'vernier-pipeline': {
    ordinal: '04',
    name: 'Precision CAD Vernier & Signal Bus',
    summary:
      'A gliding cobalt measurement caliper sweeps across a calibrated ruler while a 4-stage CAD signal bus pulses through each submitted answer datum chip in sequence.',
    motion: 'Gliding caliper & bus pulse',
    continuity: '4 answer datum chips',
    surface: 'Calibrated drafting rail',
  },
  'spatial-compass': {
    ordinal: '05',
    name: 'Floating Optical Compass',
    summary:
      'Ultra-minimalist 3D spatial focus: the submitted questionnaire recedes behind a soft frosted veil while an elevated liquid-glass prism floats centre-stage with a counter-rotating CAD azimuth compass.',
    motion: 'Counter-rotating azimuth rings',
    continuity: 'Veiled answers behind',
    surface: '3D floating glass prism',
  },
}

function WorkingFacets({
  showcase,
}: Readonly<{ readonly showcase: WorkingCadShowcase }>): ReactElement {
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-2 font-mono text-[10.5px] tracking-wider uppercase">
      <span data-working-facet="motion" className="text-[var(--cad-ink)]">
        {showcase.motion}
      </span>
      <span aria-hidden="true" className="text-[var(--cad-ink-2)]">
        ·
      </span>
      <span data-working-facet="continuity" className="text-[var(--cad-ink-2)]">
        {showcase.continuity}
      </span>
      <span aria-hidden="true" className="text-[var(--cad-ink-2)]">
        ·
      </span>
      <span data-working-facet="surface" className="font-semibold text-[var(--cad-blue-ink)]">
        {showcase.surface}
      </span>
    </p>
  )
}

/** @riviere-role ui-page */
export function WorkingAnimationCadMockupsPage(): ReactElement {
  return (
    <section aria-label="Problem definition working animation mockups" className="space-y-9 pb-12">
      <div className="space-y-1.5">
        <div className="flex items-center gap-2.5">
          <span className="cad-card inline-flex items-center px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--cad-ink)]">
            EP-15
          </span>
          <h1 className="m-0 font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
            Problem definition — AI working animations
          </h1>
        </div>

        <p className="m-0 max-w-[760px] text-[13px] leading-normal text-[var(--cad-ink)]">
          Five Living CAD designs for the first step of the epic workflow, right after the
          maintainer submits the 4 Problem Definition questionnaire answers and waits for the AI to
          process them. Click Replay submit on any stage bar to test the transition from filled
          answers into the waiting state.
        </p>
      </div>

      {workingCadTreatments().map((treatment) => {
        const showcase = WORKING_CAD_SHOWCASES[treatment]
        return (
          <article
            key={treatment}
            aria-label={`Option ${showcase.ordinal} ${showcase.name}`}
            className="space-y-2.5"
          >
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="font-mono text-[26px] leading-none font-semibold text-[var(--cad-blue-ink)]">
                {showcase.ordinal}
              </span>
              <h2 className="m-0 font-head text-[15px] font-bold text-[var(--cad-ink)]">
                {showcase.name}
              </h2>
              <p className="m-0 max-w-[740px] text-[13px] leading-normal text-[var(--cad-ink)]">
                {showcase.summary}
              </p>
            </div>
            <WorkingFacets showcase={showcase} />
            <ProblemDefinitionWorkspaceFrame answers={SUBMITTED_PROBLEM_ANSWERS}>
              <WorkingCadSurface treatment={treatment} answers={SUBMITTED_PROBLEM_ANSWERS} />
            </ProblemDefinitionWorkspaceFrame>
          </article>
        )
      })}
    </section>
  )
}
