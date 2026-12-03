import { useState, type ReactElement } from 'react'
import { SegmentedControl } from '../../design-system/primitives'
import type {
  ReadingMockupContent,
  ReadingViewMode,
  TypographyTokenSpec,
} from './reading-cad-spec-strip'
import {
  ReadingCadSurface,
  readingCadTreatments,
  type ReadingCadTreatment,
} from './reading-cad-surfaces'
import { SyncLifecycleStrip, type AgentSyncState } from './reading-cad-sync-control'

const MOCKUP_CONTENT: ReadingMockupContent = {
  questions: [
    {
      id: 'q-1',
      code: 'Q1',
      context: 'Clarifying sign-off authority',
      prompt: 'When an epic reaches PRD approval, who signs off changes before tasks are created?',
      initialAnswer:
        'Only me. The factory is built for a single human director reviewing decisions between overnight agent runs.',
      placeholder: 'Write your answer here...',
    },
    {
      id: 'q-2',
      code: 'Q2',
      context: 'Sizing weekly cadence',
      prompt: 'How often do the active epics change stage in a typical week?',
      initialAnswer: '',
      placeholder: 'Click here to type your answer and feel the focus halo...',
    },
  ],
  draft: {
    eyebrow: 'Stage 01 · Problem definition · Draft v2',
    title: 'Unifying multi-epic visibility across overnight runs',
    subtitle: 'problem-definition.md · written from 6 answers · editable rich prose',
    sectionOneHeading: '1. Who has the problem',
    sectionOneHighlight: 'The solo maintainer running this repository alone',
    sectionOneRest:
      ', coordinating autonomous AI coding agents across concurrent epics without a team dashboard or manual status meetings.',
    sectionTwoHeading: '2. What is the problem',
    sectionTwoSubheading: 'Operational friction at session start',
    sectionTwoEditableBody:
      'Six epics run concurrently and each stage marker lives inside a repository file that only a CLI query can inspect. Nothing tells me at a glance which epic is waiting on my decision without polling each branch and inspecting',
    sectionTwoCodeToken: 'marker.yml',
    sectionThreeHeading: '3. Constraints & evidence',
    sectionThreeBullets: [
      'Desktop wide (1440px) and laptop (1280px) workspaces only; comfortable 660–680px reading measure.',
      'All planning artefacts remain Git-versioned Markdown files edited directly from the workspace.',
      'Questions from the agent must read distinctly from human-authored prose and open directly for editing.',
    ],
  },
}

interface ReadingShowcase {
  readonly ordinal: string
  readonly name: string
  readonly summary: string
  readonly atmosphere: string
  readonly focusEffect: string
  readonly scaleName: string
  readonly initialSyncState: AgentSyncState
  readonly specTokens: readonly TypographyTokenSpec[]
}

const READING_SHOWCASES: Readonly<Record<ReadingCadTreatment, ReadingShowcase>> = {
  'luminous-halo': {
    ordinal: '01',
    name: 'Luminous Halo Vellum',
    summary:
      'Daylight porcelain sheet kissed by a soft cerulean-and-teal ambient colour blur, pairing translucent frosted prompt plates for agent questions with a cobalt optical focus halo on editable blocks.',
    atmosphere: 'Cerulean & teal ambient wash',
    focusEffect: 'Soft cobalt optical halo',
    scaleName: 'Balanced editorial (15.5px)',
    initialSyncState: 'desynced',
    specTokens: [
      { role: 'H1', spec: '26px / 700 / 1.20 / -0.025em' },
      { role: 'H2', spec: '18px / 700 / 1.32' },
      { role: 'H3', spec: '15px / 600 / 1.38' },
      { role: 'Body', spec: '15.5px / 400 / 1.74' },
      { role: 'Agent Q', spec: '14.5px / 600 / 1.45' },
      { role: 'Answer', spec: '14.5px / 400 / 1.68' },
      { role: 'Code', spec: '12.5px mono' },
      { role: 'Measure', spec: '680px' },
    ],
  },
  'chromatic-aura': {
    ordinal: '02',
    name: 'Refractive Edge Aura',
    summary:
      'A crisp frosted sheet backlit by a subtle cobalt-to-emerald chromatic perimeter halo, with an architectural left margin datum gutter (§01, §02, Q1) that lights up on whichever block you edit.',
    atmosphere: 'Backlit chromatic edge blur',
    focusEffect: 'Margin datum + top hairline',
    scaleName: 'Crisp architectural (15px)',
    initialSyncState: 'synced',
    specTokens: [
      { role: 'H1', spec: '24px / 700 / 1.22 / -0.02em' },
      { role: 'H2', spec: '17px / 700 / 1.32' },
      { role: 'H3', spec: '14.5px / 600 / 1.38' },
      { role: 'Body', spec: '15px / 400 / 1.70' },
      { role: 'Agent Q', spec: '14px / 600 / 1.45' },
      { role: 'Answer', spec: '14px / 400 / 1.65' },
      { role: 'Code', spec: '12.5px mono' },
      { role: 'Measure', spec: '660px' },
    ],
  },
  'navy-crown': {
    ordinal: '03',
    name: 'Deep Navy Crown & Daylight Paper',
    summary:
      'A smoked-navy glass document header with a diffused cobalt-teal horizon blur anchors the title and metadata, opening onto a generous 16px long-form reading canvas with raised editable answer cards.',
    atmosphere: 'Navy atmospheric header blur',
    focusEffect: 'Raised sapphire focus bloom',
    scaleName: 'Generous long-form (16px)',
    initialSyncState: 'desynced',
    specTokens: [
      { role: 'H1', spec: '28px / 700 / 1.16 / -0.03em' },
      { role: 'H2', spec: '19px / 700 / 1.28' },
      { role: 'H3', spec: '15.5px / 600 / 1.36' },
      { role: 'Body', spec: '16px / 400 / 1.76' },
      { role: 'Agent Q', spec: '15px / 600 / 1.42' },
      { role: 'Answer', spec: '15px / 400 / 1.70' },
      { role: 'Code', spec: '13px mono' },
      { role: 'Measure', spec: '680px' },
    ],
  },
  'liquid-blocks': {
    ordinal: '04',
    name: 'Suspended Liquid Glass Blocks',
    summary:
      'Each agent exchange and draft section floats as an independent frosted glass slab over a cerulean-emerald colour-blurred drafting mat, lifting slightly in Z-space when you click in to edit.',
    atmosphere: 'Blurred colour-pool glass mat',
    focusEffect: 'Z-lifted active section slab',
    scaleName: 'Modular studio (15px)',
    initialSyncState: 'notified',
    specTokens: [
      { role: 'H1', spec: '25px / 700 / 1.20 / -0.022em' },
      { role: 'H2', spec: '17.5px / 700 / 1.30' },
      { role: 'H3', spec: '14.5px / 600 / 1.38' },
      { role: 'Body', spec: '15px / 400 / 1.72' },
      { role: 'Agent Q', spec: '14px / 600 / 1.44' },
      { role: 'Answer', spec: '14.5px / 400 / 1.68' },
      { role: 'Code', spec: '12.5px mono' },
      { role: 'Measure', spec: '680px' },
    ],
  },
  'drafting-linen': {
    ordinal: '05',
    name: 'Atmospheric Drafting Linen',
    summary:
      'Borderless-feeling editorial minimalism over whisper-tinted linen with a soft aurora corner blur and fading hairline rules; only the block you are actively editing blooms into a luminous glass spotlight.',
    atmosphere: 'Soft aurora corner diffusion',
    focusEffect: 'Isolated glass spotlight frame',
    scaleName: 'Pure editorial (15.5px / 30px H1)',
    initialSyncState: 'synced',
    specTokens: [
      { role: 'H1', spec: '30px / 700 / 1.14 / -0.03em' },
      { role: 'H2', spec: '19px / 600 / 1.28' },
      { role: 'H3', spec: '15.5px / 600 / 1.38' },
      { role: 'Body', spec: '15.5px / 400 / 1.78' },
      { role: 'Agent Q', spec: '15.5px / 600 / 1.40' },
      { role: 'Answer', spec: '15px / 400 / 1.72' },
      { role: 'Code', spec: '13px mono' },
      { role: 'Measure', spec: '660px' },
    ],
  },
}

const VIEW_MODE_ITEMS: readonly { readonly value: ReadingViewMode; readonly label: string }[] = [
  { value: 'both', label: 'Both views' },
  { value: 'questions', label: 'Agent questions' },
  { value: 'draft', label: 'Draft file' },
]

function ReadingFacets({
  showcase,
}: Readonly<{ readonly showcase: ReadingShowcase }>): ReactElement {
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-2 font-mono text-[10.5px] tracking-wider uppercase">
      <span data-reading-facet="atmosphere" className="text-[var(--cad-ink)]">
        {showcase.atmosphere}
      </span>
      <span aria-hidden="true" className="text-[var(--cad-ink-2)]">
        ·
      </span>
      <span data-reading-facet="focus" className="text-[var(--cad-ink-2)]">
        {showcase.focusEffect}
      </span>
      <span aria-hidden="true" className="text-[var(--cad-ink-2)]">
        ·
      </span>
      <span data-reading-facet="scale" className="font-semibold text-[var(--cad-blue-ink)]">
        {showcase.scaleName}
      </span>
    </p>
  )
}

/** @riviere-role ui-page */
export function ReadingCanvasCadMockupsPage(): ReactElement {
  const [viewMode, setViewMode] = useState<ReadingViewMode>('both')

  return (
    <section aria-label="Centre reading and editing canvas mockups" className="space-y-8 pb-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <span className="cad-card inline-flex items-center px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--cad-ink)]">
              EP-15
            </span>
            <h1 className="m-0 font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
              Centre reading & editing canvas — Living CAD
            </h1>
          </div>
          <p className="m-0 max-w-[740px] text-[13px] leading-normal text-[var(--cad-ink)]">
            Five editorial treatments for the centre workspace covering agent follow-up questions
            (live editable answers), the draft Markdown document, and the bespoke Agent Sync
            control. Editing any page switches the sync control to Desynced; clicking it notifies
            the agent to review your changes.
          </p>
        </div>

        <SegmentedControl
          ariaLabel="Switch reading mockup view mode"
          options={VIEW_MODE_ITEMS}
          value={viewMode}
          onValueChange={setViewMode}
        />
      </div>

      <div className="max-w-[760px]">
        <SyncLifecycleStrip />
      </div>

      {readingCadTreatments().map((treatment) => {
        const showcase = READING_SHOWCASES[treatment]
        return (
          <article
            key={treatment}
            aria-label={`Option ${showcase.ordinal} ${showcase.name}`}
            className="max-w-[760px] space-y-2.5"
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
            <ReadingFacets showcase={showcase} />
            <ReadingCadSurface
              treatment={treatment}
              viewMode={viewMode}
              content={MOCKUP_CONTENT}
              specTokens={showcase.specTokens}
              initialSyncState={showcase.initialSyncState}
            />
          </article>
        )
      })}
    </section>
  )
}
