import type { ReactElement } from 'react'
import { Button, StatusSignal } from '../../design-system/primitives'
import {
  AgentChecklistBlock,
  AgentQuestionBlock,
  MockupSection,
  SectionApprovalRow,
} from './mockup-artifact-blocks'

/** @riviere-role ui-component */
export function ArchitectureApprovalArtifact(): ReactElement {
  return (
    <>
      <MockupSection title="1. Context" approval={<SectionApprovalRow approved />}>
        <p className="m-0">
          The PRD asks for a workspace that states a stage and takes an answer on the page. This
          document names what owns that behaviour.
        </p>
      </MockupSection>

      <MockupSection title="2. Where the pieces sit" approval={<SectionApprovalRow approved />}>
        <p className="m-0">
          The stage machine belongs to the planning packages. The BFF is the only process that reads
          them for the web app.
        </p>
      </MockupSection>

      <MockupSection title="3. What this rules out" approval={<SectionApprovalRow approved={false} />}>
        <p className="m-0">
          Queueing answers for a separate process, because the page has to answer you before you
          leave it.
        </p>
      </MockupSection>

      <AgentChecklistBlock
        checks={[
          { label: 'Every PRD question is answered here', passed: true },
          { label: 'Boundaries are named and owned by one package', passed: true },
          { label: 'Each component has one responsibility', passed: true },
          { label: 'No architecture decision sits in the PRD instead', passed: true },
        ]}
      />
    </>
  )
}

/** @riviere-role ui-component */
export function DogfoodingArtifact(): ReactElement {
  return (
    <>
      <MockupSection title="1. What has to be dogfooded" approval={<SectionApprovalRow approved />}>
        <p className="m-0">
          The next two epics go through this workspace instead of a terminal, one stage at a time,
          before this epic can be called finished.
        </p>
      </MockupSection>

      <MockupSection title="2. Blockers">
        <div className="my-2 rounded-cad border-2 border-[var(--cad-amber)] bg-[var(--cad-amber)]/6 p-2.5">
          <div className="mb-1 flex items-center justify-between">
            <StatusSignal label="BLOCKER · NEEDS YOU" tone="amber" />
            <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">B-1</span>
          </div>
          <p className="m-0 mb-1 text-[12.5px] text-[var(--cad-ink)]">
            The delivery stage has never been run on a page, because no epic has reached it since the
            workspace existed. Pick the epic that runs it first.
          </p>
          <AgentQuestionBlock
            question="Which epic reaches delivery planning first?"
            why="The answer decides when this blocker clears, and the stage cannot advance while it is open."
            options={[
              { label: 'Éclair Filters', detail: 'Already at architecture drafting.' },
              { label: 'Cross-Repo Graph Linking', detail: 'Still at problem definition.' },
            ]}
            ownAnswerPlaceholder="Or name another epic…"
          />
        </div>

        <div className="my-2 rounded-cad border border-[var(--cad-line)] bg-white p-2.5">
          <div className="mb-1 flex items-center justify-between">
            <StatusSignal label="BLOCKER · CLEARED" tone="teal" />
            <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">B-2</span>
          </div>
          <p className="m-0 text-[12.5px] text-[var(--cad-ink-2)]">
            The workspace had no way to show a stage that produces no document. Task creation is now
            a stage with its own page section.
          </p>
        </div>
      </MockupSection>
    </>
  )
}

/** @riviere-role ui-component */
export function DeliveryPlanningArtifact(): ReactElement {
  return (
    <>
      <MockupSection title="M1 · You can see where an epic is" approval={<SectionApprovalRow approved />}>
        <div className="my-1 space-y-1.5">
          <div className="rounded-cad border border-[var(--cad-line)] bg-white p-2">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-medium text-[var(--cad-ink)]">
                D1.1 The workspace shows the 10 stages
              </span>
              <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">4 CRITERIA</span>
            </div>
            <p className="m-0 mt-1 text-[11px] text-[var(--cad-ink-2)]">
              A maintainer opens any epic and reads which stage it is in without running a command.
            </p>
          </div>
          <div className="rounded-cad border border-[var(--cad-line)] bg-white p-2">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-medium text-[var(--cad-ink)]">
                D1.2 A stage states what it is waiting for
              </span>
              <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">3 CRITERIA</span>
            </div>
            <p className="m-0 mt-1 text-[11px] text-[var(--cad-ink-2)]">
              Every stage says either the agent is working, it needs an answer, or it needs approval.
            </p>
          </div>
        </div>
      </MockupSection>

      <MockupSection title="M2 · You can answer and approve on the page">
        <p className="m-0 mb-1 flex items-center gap-2 text-[var(--cad-ink-3)]">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--cad-blue)]" />
          The agent is writing the deliverables for this milestone now.
        </p>
        <p className="m-0 text-[11.5px] text-[var(--cad-ink-2)]">
          Each one has to be an outcome you can see, with acceptance criteria that can be observed.
          Deliverables that restate an activity are refused before this stage can advance.
        </p>
      </MockupSection>
    </>
  )
}

/** @riviere-role ui-component */
export function TaskCreationArtifact(): ReactElement {
  return (
    <MockupSection title="Creating the issues">
      <p className="m-0 mb-2 text-[12px] text-[var(--cad-ink-2)]">
        Milestone <span className="font-mono">software-factory-ux</span> and label{' '}
        <span className="font-mono">software-factory</span> exist. The agent is creating one issue per
        deliverable.
      </p>
      <div className="my-2 space-y-1">
        {[
          { code: 'D1.1', title: 'The workspace shows the 10 stages', issue: 512 },
          { code: 'D1.2', title: 'A stage states what it is waiting for', issue: 513 },
          { code: 'D2.1', title: 'Answering a question on the page', issue: 514 },
          { code: 'D2.2', title: 'Approving a stage records who and when', issue: 515 },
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
            <span className="font-mono text-[11px] font-semibold text-[var(--cad-teal)]">
              {`#${String(row.issue)}`}
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between rounded-cad border border-dashed border-[var(--cad-line)] px-2 py-1.5 text-[var(--cad-ink-3)]">
          <span className="flex items-center gap-2">
            <span className="font-mono text-[10px]">D2.3</span>
            <span className="text-[12px]">A return shows in the rail</span>
          </span>
          <span className="font-mono text-[11px]">creating…</span>
        </div>
      </div>
      <p className="m-0 text-[11.5px] text-[var(--cad-ink-3)]">
        Nothing is needed from you at this stage. The issues are the record.
      </p>
    </MockupSection>
  )
}

/** @riviere-role ui-component */
export function PlanningCompleteArtifact(): ReactElement {
  return (
    <>
      <div className="mb-3 flex items-center justify-between rounded-cad border border-[var(--cad-teal)]/40 bg-[var(--cad-teal)]/6 px-3 py-2">
        <div>
          <div className="text-[12.5px] font-semibold text-[var(--cad-ink)]">
            Planning is finished for this epic
          </div>
          <div className="text-[11.5px] text-[var(--cad-ink-2)]">
            6 issues are open in milestone software-factory-ux. Implementation runs per issue from
            here.
          </div>
        </div>
        <StatusSignal label="6 ISSUES CREATED" tone="teal" />
      </div>

      <MockupSection title="M1 · You can see where an epic is">
        <div className="my-1 space-y-1">
          {[
            { code: 'D1.1', title: 'The workspace shows the 10 stages', issue: 512, merged: true },
            { code: 'D1.2', title: 'A stage states what it is waiting for', issue: 513, merged: true },
          ].map((row) => (
            <div key={row.code} className="flex items-center justify-between border-b border-[var(--cad-line-soft)] py-1.5">
              <span className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-semibold text-[var(--cad-blue)]">
                  {row.code}
                </span>
                <span className="text-[12px] text-[var(--cad-ink)]">{row.title}</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-[var(--cad-blue)]">{`#${String(row.issue)}`}</span>
                <StatusSignal label={row.merged ? 'MERGED' : 'OPEN'} tone={row.merged ? 'teal' : 'cobalt'} />
              </span>
            </div>
          ))}
        </div>
      </MockupSection>

      <MockupSection title="M2 · You can answer and approve on the page">
        <div className="my-1 space-y-1">
          {[
            { code: 'D2.1', title: 'Answering a question on the page', issue: 514, merged: false },
            { code: 'D2.2', title: 'Approving a stage records who and when', issue: 515, merged: false },
          ].map((row) => (
            <div key={row.code} className="flex items-center justify-between border-b border-[var(--cad-line-soft)] py-1.5">
              <span className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-semibold text-[var(--cad-blue)]">
                  {row.code}
                </span>
                <span className="text-[12px] text-[var(--cad-ink)]">{row.title}</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-[var(--cad-blue)]">{`#${String(row.issue)}`}</span>
                <StatusSignal label="OPEN" tone="cobalt" />
              </span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <Button variant="secondary" size="sm">
            Send back to PRD drafting
          </Button>
          <Button variant="ghost" size="sm">
            Archive epic
          </Button>
        </div>
      </MockupSection>
    </>
  )
}
