import type { ReactElement } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { GlassPanel, StatusSignal } from '../../design-system/primitives'
import { AgentQuestionBlock } from './mockup-artifact-blocks'
import {
  ArchitectureDraftingArtifact,
  PrdApprovalArtifact,
  PrdDraftingArtifact,
  ProblemDefinitionArtifact,
  SolutionExplorationArtifact,
} from './mockup-stage-artifacts'
import {
  ArchitectureApprovalArtifact,
  DeliveryPlanningArtifact,
  DogfoodingArtifact,
  PlanningCompleteArtifact,
  TaskCreationArtifact,
} from './mockup-stage-artifacts-late'

interface MockupStage {
  readonly ordinal: number
  readonly stage: string
  readonly label: string
  readonly fileName: string
  readonly state: 'complete' | 'current' | 'locked'
  readonly gate: string
  readonly artifact: ReactElement
}

const STAGES: readonly MockupStage[] = [
  {
    ordinal: 1,
    stage: 'problem-definition',
    label: 'Problem definition',
    fileName: 'problem-definition.md',
    state: 'complete',
    gate: 'Approved by you on 27 Nov',
    artifact: <ProblemDefinitionArtifact />,
  },
  {
    ordinal: 2,
    stage: 'solution-exploration',
    label: 'Solution exploration',
    fileName: 'solution-exploration.md',
    state: 'complete',
    gate: 'Approved by you on 28 Nov',
    artifact: <SolutionExplorationArtifact />,
  },
  {
    ordinal: 3,
    stage: 'prd-drafting',
    label: 'PRD drafting',
    fileName: 'prd.md',
    state: 'complete',
    gate: 'The agent finished this and moved on',
    artifact: <PrdDraftingArtifact />,
  },
  {
    ordinal: 4,
    stage: 'prd-approval',
    label: 'PRD approval',
    fileName: 'prd.md',
    state: 'current',
    gate: 'Waiting for you to approve the PRD',
    artifact: <PrdApprovalArtifact />,
  },
  {
    ordinal: 5,
    stage: 'architecture-drafting',
    label: 'Architecture drafting',
    fileName: 'architecture.md',
    state: 'locked',
    gate: 'The agent is writing this and needs one answer',
    artifact: <ArchitectureDraftingArtifact />,
  },
  {
    ordinal: 6,
    stage: 'architecture-approval',
    label: 'Architecture approval',
    fileName: 'architecture.md',
    state: 'locked',
    gate: 'Waiting for you to approve the architecture',
    artifact: <ArchitectureApprovalArtifact />,
  },
  {
    ordinal: 7,
    stage: 'dogfooding',
    label: 'Dogfooding',
    fileName: 'dogfooding.md',
    state: 'locked',
    gate: '1 blocker needs you',
    artifact: <DogfoodingArtifact />,
  },
  {
    ordinal: 8,
    stage: 'delivery-planning',
    label: 'Delivery planning',
    fileName: 'delivery.md',
    state: 'locked',
    gate: 'The agent is writing M2',
    artifact: <DeliveryPlanningArtifact />,
  },
  {
    ordinal: 9,
    stage: 'task-creation',
    label: 'Task creation',
    fileName: 'no document',
    state: 'locked',
    gate: 'Nothing is needed from you',
    artifact: <TaskCreationArtifact />,
  },
  {
    ordinal: 10,
    stage: 'planning-complete',
    label: 'Planning complete',
    fileName: 'milestone tickets',
    state: 'locked',
    gate: 'Planning is finished',
    artifact: <PlanningCompleteArtifact />,
  },
]

function parseOrdinal(raw: string | null): number {
  const parsed = Number(raw)
  return STAGES.find((candidate) => candidate.ordinal === parsed)?.ordinal ?? 1
}

function ThreadsMargin({ stage }: Readonly<{ readonly stage: number }>): ReactElement {
  if (stage === 4) {
    return (
      <div className="w-[240px] shrink-0 space-y-2">
        <div className="font-mono text-[9.5px] tracking-wider text-[var(--cad-ink-3)] uppercase">
          Comments on this page
        </div>
        <div className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] p-2.5">
          <div className="mb-1 flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold text-[var(--cad-blue)]">
              C-04 · Requirements
            </span>
            <StatusSignal label="OPEN" tone="amber" />
          </div>
          <p className="m-0 mb-1 text-[11.5px] text-[var(--cad-ink)]">
            <b>You:</b> Recording who approved a stage is not a requirement, it is an audit trail.
            Why is it in the PRD?
          </p>
          <p className="m-0 text-[11.5px] text-[var(--cad-ink-2)]">
            <b>Agent:</b> You asked for approvals to be visible to someone else. That needs a record
            of who approved. Say if you would rather drop it.
          </p>
        </div>
        <div className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] p-2.5">
          <div className="mb-1 flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold text-[var(--cad-blue)]">
              C-03 · Problem summary
            </span>
            <StatusSignal label="RESOLVED" tone="teal" />
          </div>
          <p className="m-0 text-[11.5px] text-[var(--cad-ink-2)]">
            <b>You:</b> Six epics is an example, not a number in the problem.
          </p>
        </div>
      </div>
    )
  }
  if (stage === 5) {
    return (
      <div className="w-[240px] shrink-0 space-y-2">
        <div className="font-mono text-[9.5px] tracking-wider text-[var(--cad-ink-3)] uppercase">
          Open questions on this page
        </div>
        <div className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] p-2.5">
          <div className="mb-1 font-mono text-[10px] font-semibold text-[var(--cad-amber)]">
            1 OPEN · SECTION 3
          </div>
          <p className="m-0 text-[11.5px] text-[var(--cad-ink)]">
            May the BFF start the planning agent?
          </p>
        </div>
        <div className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] p-2.5">
          <div className="mb-1 font-mono text-[10px] text-[var(--cad-teal)]">2 ANSWERED</div>
          <p className="m-0 text-[11.5px] text-[var(--cad-ink-2)]">
            Where does the stage machine live?
          </p>
          <p className="m-0 text-[11.5px] text-[var(--cad-ink-2)]">
            What reads the planning files?
          </p>
        </div>
      </div>
    )
  }
  return (
    <div className="w-[240px] shrink-0">
      <div className="rounded-cad border border-dashed border-[var(--cad-line)] p-3 font-mono text-[10.5px] leading-relaxed text-[var(--cad-ink-3)]">
        {stage === 1
          ? 'NO COMMENTS ON THIS PAGE YET. SELECT ANY TEXT TO COMMENT ON IT.'
          : 'NO OPEN COMMENTS ON THIS PAGE.'}
      </div>
    </div>
  )
}

/** @riviere-role ui-page */
export function PlanningMockupsPage(): ReactElement {
  const [searchParams] = useSearchParams()
  const ordinal = parseOrdinal(searchParams.get('stage'))
  const stage = STAGES.find((candidate) => candidate.ordinal === ordinal) ?? STAGES[0]
  if (stage === undefined) {
    return <GlassPanel padding="md">No mockup</GlassPanel>
  }

  return (
    <section aria-label="Planning workspace mockups" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--cad-navy)]">
            EP-15
          </span>
          <h1 className="m-0 font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
            Software Factory UX
          </h1>
        </div>
        <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">
          STATIC MOCKUP · STAGE {stage.ordinal} OF 10 · CLICK THE RAIL TO MOVE
        </span>
      </div>

      <div className="flex items-start gap-3">
        <nav
          aria-label="Mockup stage picker"
          className="w-[210px] shrink-0 overflow-hidden rounded-cad border border-white/95 bg-[var(--cad-glass-hi)] shadow-xs"
        >
          <div className="flex h-9 items-center border-b border-[var(--cad-line-soft)] px-3 font-mono text-[10px] font-semibold tracking-wider text-[var(--cad-ink-2)] uppercase">
            Stages (10)
          </div>
          <ol className="m-0 list-none p-0">
            {STAGES.map((candidate) => (
              <li key={candidate.stage}>
                <Link
                  to={`/__mockups/planning?stage=${String(candidate.ordinal)}`}
                  className={`flex items-center justify-between gap-2 border-b border-[var(--cad-line-soft)] px-2.5 py-2 text-[12px] no-underline last:border-b-0 ${
                    candidate.ordinal === stage.ordinal
                      ? 'bg-[var(--cad-blue)]/8 font-semibold text-[var(--cad-blue)]'
                      : 'text-[var(--cad-ink-2)] hover:bg-[var(--cad-paper)]/60'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">
                      {String(candidate.ordinal).padStart(2, '0')}
                    </span>
                    <span>{candidate.label}</span>
                  </span>
                  <span className="font-mono text-[10.5px]">
                    {candidate.state === 'complete' ? (
                      <span className="text-[var(--cad-teal)]">✓</span>
                    ) : (
                      <span
                        className={
                          candidate.state === 'current'
                            ? 'text-[var(--cad-blue)]'
                            : 'text-[var(--cad-ink-3)]'
                        }
                      >
                        ·
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </nav>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-3 py-2">
            <div className="flex items-center gap-2">
              <StatusSignal
                label={`STAGE ${stage.ordinal} OF 10 · ${stage.label.toUpperCase()}`}
                tone={stage.state === 'current' ? 'amber' : 'cobalt'}
              />
              <span className="text-[12px] text-[var(--cad-ink-2)]">{stage.gate}</span>
            </div>
            <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">
              {stage.fileName}
            </span>
          </div>

          <GlassPanel elevated padding="md">
            <article className="cad-prose-measure mx-auto">
              <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
                {stage.label}
              </h2>
              <p className="m-0 mb-4 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
                Written by the agent · you answer and approve on this page
              </p>
              {stage.artifact}
            </article>
          </GlassPanel>
        </div>

        <ThreadsMargin stage={stage.ordinal} />
      </div>

      <GlassPanel padding="md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
            Note on this mockup
          </span>
          <Link
            to="/__mockups/planning?stage=4"
            className="font-mono text-[10.5px] text-[var(--cad-blue)] no-underline hover:underline"
          >
            JUMP TO THE APPROVAL STAGE
          </Link>
        </div>
        <p className="m-0 mt-2 mb-2 text-[12.5px] text-[var(--cad-ink)]">
          There is no chat panel anywhere in this. The agent asks its questions inside the document,
          as blocks with options you pick, and you approve a section on the section itself.
        </p>
        <p className="m-0 text-[12.5px] text-[var(--cad-ink-2)]">
          The agent can put anything in those blocks: a diagram, a checklist, three options side by
          side. A question that is still open is a block in the section it belongs to, and the right
          margin lists the open ones so you can find them.
        </p>
        <div className="mt-3 max-w-[520px]">
          <AgentQuestionBlock
            question="Is this the shape you want the workspace to have?"
            why="Every stage below is built on this block, so it is the cheapest moment to change it."
            options={[
              {
                label: 'Yes, this is it',
                detail: 'Questions, proposals and approvals all live in the document.',
              },
              {
                label: 'Mostly, but the blocks need work',
                detail: 'Comment on the shape of the block itself.',
              },
            ]}
            ownAnswerPlaceholder="Or describe what is missing…"
          />
        </div>
      </GlassPanel>
    </section>
  )
}
