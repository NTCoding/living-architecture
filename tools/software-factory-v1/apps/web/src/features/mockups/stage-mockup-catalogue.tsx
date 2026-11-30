import type { ReactElement } from 'react'
import { StatusSignal } from '../../design-system/primitives'
import {
  AgentDiagramBlock,
  MockupQuestions,
  MockupSection,
  SectionApprovalRow,
} from './mockup-artifact-blocks'
import type { MockupThread } from './mockup-thread-card'
import { MockupApproveBar, MockupWorkspace } from './mockup-workspace-shell'

const NO_THREADS: readonly MockupThread[] = []

/** @riviere-role ui-component */
const DRAFT_THREAD: readonly MockupThread[] = [
  {
    id: 'C-01',
    anchor: 'section 2',
    status: 'open',
    you: 'That sentence is a claim about the product. Say what I cannot do instead.',
    agent: 'Rewritten. Take it or pick the other wording.',
    options: [
      { label: 'Nothing tells me which epic is waiting', detail: 'Names what you cannot do.' },
      { label: 'I run a command per epic', detail: 'Names the cost instead.' },
    ],
  },
]

/** @riviere-role ui-component */
const APPROVAL_THREAD: readonly MockupThread[] = [
  {
    id: 'C-04',
    anchor: 'requirement 3',
    status: 'open',
    you: 'Recording who approved a stage is an audit trail, not a requirement.',
    agent: 'You asked for approvals to be visible to someone else, and that needs a record. Say if you would rather drop it and I will take the requirement out.',
  },
  {
    id: 'C-03',
    anchor: 'problem summary',
    status: 'resolved',
    you: 'Six epics is an example, not a number in the problem.',
    agent: 'Removed the number.',
  },
]

/** @riviere-role ui-component */
const QUESTION_THREAD: readonly MockupThread[] = [
  {
    id: 'C-01',
    anchor: 'section 3',
    status: 'open',
    you: 'Why does the stage machine live in the planning packages?',
    agent: 'Because the web app and the CLI both read it. I cannot write the rest of this section until you answer the question below.',
    options: [
      { label: 'Yes, the BFF may run the agent', detail: 'Then the stage machine only serves reads.' },
      { label: 'No, the BFF only queues work', detail: 'Then it needs a queue and a runner.' },
    ],
  },
]

/** @riviere-role ui-component */
const BLOCKER_THREAD: readonly MockupThread[] = [
  {
    id: 'C-01',
    anchor: 'blocker 1',
    status: 'open',
    you: 'Éclair Filters runs delivery first.',
    agent: 'Noted. That clears blocker 1, and blocker 2 clears itself when task creation runs on a page for the first time.',
  },
]

/** @riviere-role ui-component */
const DELIVERY_THREAD: readonly MockupThread[] = [
  {
    id: 'C-01',
    anchor: 'M1',
    status: 'open',
    you: 'M1 and M2 ships as two releases, not one.',
    agent: 'Split. I need one more answer before the plan is whole.',
    options: [
      { label: 'Two releases', detail: 'M1 ships when the rail works.' },
      { label: 'One release', detail: 'Nothing ships until the comments work too.' },
    ],
  },
]



interface StageMockup {
  readonly ordinal: number
  readonly label: string
  readonly gate: string
  readonly fileName: string
  readonly openComments: number
  readonly threads: readonly MockupThread[]
  readonly body: ReactElement
}

interface StageMockup {
  readonly ordinal: number
  readonly label: string
  readonly gate: string
  readonly fileName: string
  readonly openComments: number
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
    gate: 'The agent needs your answers',
    fileName: 'solution-exploration.md',
    openComments: 0,
    threads: NO_THREADS,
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
    gate: 'The agent is drafting, 1 open comment',
    fileName: 'prd.md',
    openComments: 1,
    threads: DRAFT_THREAD,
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
    gate: 'Waiting for you: 1 open comment on a requirement',
    fileName: 'prd.md',
    openComments: 1,
    threads: APPROVAL_THREAD,
    body: (
      <>
        <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">PRD</h2>
        <MockupSection title="1. Problem summary" approval={<SectionApprovalRow approved />}>
          <p className="m-0">
            Planning state is invisible outside a terminal, so a maintainer running several epics
            cannot tell which one is waiting on them.
          </p>
        </MockupSection>
        <MockupSection title="3. Requirements" approval={<SectionApprovalRow approved={false} />}>
          <ul className="m-0 list-disc space-y-1 pl-4">
            <li>The page states the stage the epic is in and what it waits for.</li>
            <li>A comment on a passage is the only thing you answer.</li>
            <li>Approving a stage records who approved it and when.</li>
          </ul>
        </MockupSection>
        <MockupApproveBar
          blocked
          approveLabel="Approve PRD"
          reason="1 open comment. The domain refuses the approval while one is open."
        />
      </>
    ),
  },
  {
    ordinal: 5,
    label: 'Architecture drafting',
    gate: 'The agent is drafting, 1 open comment',
    fileName: 'architecture.md',
    openComments: 1,
    threads: QUESTION_THREAD,
    body: (
      <>
        <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
          Architecture
        </h2>
        <p className="m-0 mb-4 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
          Written from the approved PRD · no approval at this stage
        </p>
        <MockupSection title="1. Where the pieces sit">
          <AgentDiagramBlock caption="The page asks the BFF, the BFF reads the planning packages, and the packages read the git files." />
        </MockupSection>
        <MockupSection title="3. The question this section cannot answer">
          <p className="m-0">
            Whether the BFF may run the agent is a product decision, so it sits here as a comment on
            this section until you answer it.
          </p>
        </MockupSection>
      </>
    ),
  },
  {
    ordinal: 6,
    label: 'Architecture approval',
    gate: 'Waiting for you to approve the architecture',
    fileName: 'architecture.md',
    openComments: 0,
    threads: NO_THREADS,
    body: (
      <>
        <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
          Architecture
        </h2>
        <MockupSection title="1. Where the pieces sit" approval={<SectionApprovalRow approved />}>
          <p className="m-0">
            The stage machine lives in the planning packages. The BFF is the only process that reads
            them for the page.
          </p>
        </MockupSection>
        <MockupSection title="2. What this rules out" approval={<SectionApprovalRow approved />}>
          <p className="m-0">
            Queueing answers for another process, because the page has to answer you before you
            leave it.
          </p>
        </MockupSection>
        <MockupApproveBar
          blocked={false}
          approveLabel="Approve Architecture"
          reason="No open comments. Approving moves the epic to dogfooding."
        />
      </>
    ),
  },
  {
    ordinal: 7,
    label: 'Dogfooding',
    gate: 'The agent needs your answers',
    fileName: 'dogfooding.md',
    openComments: 1,
    threads: BLOCKER_THREAD,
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
            The delivery stage has never run on a page. Name the epic that runs it first, and the
            agent records it in the comment on this section.
          </p>
        </MockupSection>
        <MockupSection title="Blocker 2">
          <p className="m-0 text-[var(--cad-ink-2)]">
            Task creation had no page of its own. It does now, so this clears when it runs.
          </p>
        </MockupSection>
      </>
    ),
  },
  {
    ordinal: 8,
    label: 'Delivery planning',
    gate: 'The agent is drafting M2, 1 open comment',
    fileName: 'delivery.md',
    openComments: 1,
    threads: DELIVERY_THREAD,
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
          <p className="m-0 flex items-center gap-2 text-[var(--cad-ink-3)]">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--cad-blue)]" />
            The agent is writing this milestone now.
          </p>
        </MockupSection>
      </>
    ),
  },
  {
    ordinal: 9,
    label: 'Task creation',
    gate: 'The agent is creating the 4th of 6 issues',
    fileName: 'no document',
    openComments: 0,
    threads: NO_THREADS,
    body: (
      <>
        <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
          Task creation
        </h2>
        <p className="m-0 mb-4 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
          Milestone software-factory-ux · label software-factory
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
        <p className="m-0 mt-3 text-[11.5px] text-[var(--cad-ink-3)]">
          Nothing is needed from you. The issues are the record.
        </p>
      </>
    ),
  },
  {
    ordinal: 10,
    label: 'Planning complete',
    gate: 'Planning is finished',
    fileName: 'milestone tickets',
    openComments: 0,
    threads: NO_THREADS,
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
          <p className="m-0 text-[var(--cad-ink-2)]">
            D1.1 and D1.2 are merged. M2 is open and waiting on implementation.
          </p>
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
      gate={mockup.gate}
      openComments={mockup.openComments}
      fileName={mockup.fileName}
      threads={mockup.threads}
      expandedId={mockup.threads[0]?.id}
      emptyMargin="NO OPEN COMMENTS ON THIS PAGE."
    >
      {mockup.body}
    </MockupWorkspace>
  )
}
