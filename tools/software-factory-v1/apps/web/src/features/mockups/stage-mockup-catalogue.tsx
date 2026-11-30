import { Fragment, type ReactElement } from 'react'
import { StatusSignal } from '../../design-system/primitives'
import {
  AgentDiagramBlock,
  MockupQuestions,
  MockupSection,
} from './mockup-artifact-blocks'
import { mockupThreads } from './mockup-stage-threads'
import type { MockupThread } from './mockup-thread-card'
import { ThreadModal } from './mockup-thread-card'
import { MockupApproveButton, MockupWorkspace } from './mockup-workspace-shell'

interface StageMockup {
  readonly ordinal: number
  readonly label: string
  readonly fileName: string
  readonly waiting: string
  readonly approve: 'none' | 'blocked' | 'ready'
  readonly working?: boolean | undefined
  readonly threads: readonly MockupThread[]
  readonly body: ReactElement
}

interface StageMockup {
  readonly ordinal: number
  readonly label: string
  readonly fileName: string
  readonly waiting: string
  readonly approve: 'none' | 'blocked' | 'ready'
  readonly working?: boolean | undefined
  readonly threads: readonly MockupThread[]
  readonly body: ReactElement
}

const QUESTIONNAIRE = (questions: readonly string[]): ReactElement => (
  <MockupQuestions questions={questions} answered={0} />
)

const STAGE_MOCKUPS: readonly StageMockup[] = [
  {
    ordinal: 2,
    label: 'Solution exploration',
    waiting: 'The agent needs your answers',
    approve: 'none',
    working: true,
    fileName: 'solution-exploration.md',
    threads: mockupThreads('none'),
    body: (
      <>
        <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
          Solution exploration
        </h2>
        {QUESTIONNAIRE([
          'What have you already tried for this problem?',
          'Which products solve something close to it, and what do they get wrong?',
          'What would make this not worth building?',
        ])}
      </>
    ),
  },
  {
    ordinal: 3,
    label: 'PRD drafting',
    waiting: '1 open comment on section 2',
    approve: 'none',
    fileName: 'prd.md',
    threads: mockupThreads('draft'),
    body: (
      <>
        <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">PRD</h2>
        <p className="m-0 mb-4 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
          Written from the two approved artefacts · no approval at this stage
        </p>
        <MockupSection title="1. Problem summary">
          <p className="m-0">
            Planning state is invisible outside a terminal, so a maintainer running several epics
            cannot tell which one is waiting on them.
          </p>
        </MockupSection>
        <MockupSection title="2. Product decision">
          <p className="m-0">
            Each epic gets a page. The page shows the artefact, a comment is the only thing you
            answer, and the workflow stage sits above it.
          </p>
        </MockupSection>
      </>
    ),
  },
  {
    ordinal: 4,
    label: 'PRD approval',
    waiting: '1 open comment on a requirement',
    approve: 'blocked',
    fileName: 'prd.md',
    threads: mockupThreads('approval'),
    body: (
      <>
        <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">PRD</h2>
        <MockupSection title="1. Problem summary">
          <p className="m-0">
            Planning state is invisible outside a terminal, so a maintainer running several epics
            cannot tell which one is waiting on them.
          </p>
        </MockupSection>
        <MockupSection title="3. Requirements">
          <ul className="m-0 list-disc space-y-1 pl-4">
            <li>The page states the stage the epic is in and what it waits for.</li>
            <li>A comment on a passage is the only thing you answer.</li>
            <li>Approving a stage records who approved it and when.</li>
          </ul>
        </MockupSection>
      </>
    ),
  },
  {
    ordinal: 5,
    label: 'Architecture drafting',
    waiting: '1 open comment on section 3',
    approve: 'none',
    fileName: 'architecture.md',
    threads: mockupThreads('question'),
    body: (
      <>
        <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
          Architecture
        </h2>
        <p className="m-0 mb-4 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
          From the approved PRD · no approval here
        </p>
        <MockupSection title="1. Where the pieces sit">
          <AgentDiagramBlock caption="The page asks the BFF, the BFF reads the planning packages, and the packages read the git files." />
        </MockupSection>
        <MockupSection title="3. The question this section cannot answer">
          <p className="m-0">Whether the BFF may run the agent is a comment on this section.</p>
        </MockupSection>
      </>
    ),
  },
  {
    ordinal: 6,
    label: 'Architecture approval',
    waiting: 'No open comments',
    approve: 'ready',
    fileName: 'architecture.md',
    threads: mockupThreads('none'),
    body: (
      <>
        <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
          Architecture
        </h2>
        <MockupSection title="1. Where the pieces sit">
          <p className="m-0">
            The stage machine lives in the planning packages. The BFF is the only process that reads
            them for the page.
          </p>
        </MockupSection>
        <MockupSection title="2. What this rules out">
          <p className="m-0">Queueing answers for another process, because the page answers you.</p>
        </MockupSection>
      </>
    ),
  },
  {
    ordinal: 7,
    label: 'Dogfooding',
    waiting: '1 blocker needs you',
    approve: 'none',
    fileName: 'dogfooding.md',
    threads: mockupThreads('blocker'),
    body: (
      <>
        <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
          Dogfooding
        </h2>
        <p className="m-0 mb-6 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
          2 blockers · 1 needs you
        </p>
        <MockupSection title="Blocker 1">
          <p className="m-0">
            The delivery stage has never run on a page. Name the epic that runs it first.
          </p>
        </MockupSection>
        <MockupSection title="Blocker 2">
          <p className="m-0 text-[var(--cad-ink-2)]">Task creation has a page now, so this clears when it runs.</p>
        </MockupSection>
      </>
    ),
  },
  {
    ordinal: 8,
    label: 'Delivery planning',
    waiting: '1 open comment on M1',
    approve: 'none',
    fileName: 'delivery.md',
    threads: mockupThreads('delivery'),
    body: (
      <>
        <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
          Delivery plan
        </h2>
        <MockupSection title="M1 · You can see where an epic is">
          <div className="space-y-1.5">
            {[
              { code: 'D1.1', title: 'The page shows the 10 stages', criteria: 4 },
              { code: 'D1.2', title: 'A stage states what it waits for', criteria: 3 },
            ].map((row) => (
              <div
                key={row.code}
                className="flex items-center justify-between rounded-cad border border-[var(--cad-line)] bg-white p-2"
              >
                <span className="text-[12.5px] font-medium text-[var(--cad-ink)]">{row.title}</span>
                <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">
                  {`${String(row.criteria)} CRITERIA`}
                </span>
              </div>
            ))}
          </div>
        </MockupSection>
        <MockupSection title="M2 · You can answer on the page">
          <p className="m-0 text-[var(--cad-ink-3)]">The agent is writing this milestone now.</p>
        </MockupSection>
      </>
    ),
  },
  {
    ordinal: 9,
    label: 'Task creation',
    waiting: 'Creating the 4th of 6 issues',
    approve: 'none',
    fileName: 'no document',
    threads: mockupThreads('none'),
    body: (
      <>
        <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
          Task creation
        </h2>
        <p className="m-0 mb-4 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
          Milestone software-factory-ux
        </p>
        <div className="space-y-1">
          {[
            { code: 'D1.1', title: 'The page shows the 10 stages', state: 'CREATED' },
            { code: 'D1.2', title: 'A stage states what it waits for', state: 'CREATED' },
            { code: 'D2.1', title: 'Answering a comment on a passage', state: 'CREATED' },
            { code: 'D2.2', title: 'Notifying the agent about an edit', state: 'IN PROGRESS' },
            { code: 'D2.3', title: 'Approval blocked on open comments', state: 'NOT STARTED' },
          ].map((row) => (
            <div
              key={row.code}
              className="flex items-center justify-between rounded-cad border border-[var(--cad-line)] bg-white px-2 py-1.5"
            >
              <span className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-semibold text-[var(--cad-blue)]">
                  {row.code}
                </span>
                <span className="text-[12px] text-[var(--cad-ink)]">{row.title}</span>
              </span>
              <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">{row.state}</span>
            </div>
          ))}
        </div>
        <p className="m-0 mt-3 text-[11.5px] text-[var(--cad-ink-3)]">Nothing is needed from you.</p>
      </>
    ),
  },
  {
    ordinal: 10,
    label: 'Planning complete',
    waiting: 'Planning is finished',
    approve: 'none',
    fileName: 'milestone tickets',
    threads: mockupThreads('none'),
    body: (
      <>
        <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
          Planning complete
        </h2>
        <div className="mb-4 flex items-center justify-between rounded-cad border border-[var(--cad-teal)]/40 bg-[var(--cad-teal)]/6 px-3 py-2">
          <div>
            <div className="text-[12.5px] font-semibold text-[var(--cad-ink)]">
              6 issues are open in milestone software-factory-ux
            </div>
            <div className="text-[11.5px] text-[var(--cad-ink-2)]">
              Implementation runs per issue from here.
            </div>
          </div>
          <StatusSignal label="6 ISSUES CREATED" tone="teal" />
        </div>
        <MockupSection title="M1 · You can see where an epic is">
          <p className="m-0 text-[var(--cad-ink-2)]">D1.1 and D1.2 are merged.</p>
        </MockupSection>
      </>
    ),
  },
]

/** @riviere-role ui-component */
export function StageMockupCatalogue({
  stage,
}: Readonly<{ readonly stage: number }>): ReactElement {
  const mockup = STAGE_MOCKUPS.find((candidate) => candidate.ordinal === stage) ?? STAGE_MOCKUPS[0]
  if (mockup === undefined) {
    return <StatusSignal label="NO MOCKUP" tone="neutral" />
  }
  return (
    <MockupWorkspace
      ordinal={mockup.ordinal}
      label={mockup.label}
      waiting={mockup.waiting}
      working={mockup.working ?? false}
      action={
        mockup.approve === 'none' ? undefined : (
          <MockupApproveButton blocked={mockup.approve === 'blocked'} approveLabel="APPROVE" />
        )
      }
      fileName={mockup.fileName}
      threads={mockup.threads}
      emptyMargin="NO OPEN COMMENTS ON THIS PAGE."
    >
      {mockup.body}
    </MockupWorkspace>
  )
}

/** @riviere-role ui-component */
export function StageThread({
  stage,
  open,
}: Readonly<{ readonly stage: number; readonly open: boolean }>): ReactElement {
  const mockup = STAGE_MOCKUPS.find((candidate) => candidate.ordinal === stage)
  const thread = mockup?.threads[0]
  if (thread === undefined) {
    return <Fragment />
  }
  return <ThreadModal thread={thread} open={open} onOpenChange={() => undefined} />
}
