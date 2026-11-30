import type { ReactElement } from 'react'
import { Button, StatusSignal } from '../../design-system/primitives'
import {
  AgentChecklistBlock,
  AgentDiagramBlock,
  AgentAnsweredBlock,
  AgentProposalBlock,
  AgentQuestionBlock,
  MockupSection,
  SectionApprovalRow,
} from './mockup-artifact-blocks'

/** @riviere-role ui-component */
export function ProblemDefinitionArtifact(): ReactElement {
  return (
    <>
      <MockupSection title="1. Who has the problem" approval={<SectionApprovalRow approved />}>
        <p className="m-0">
          The maintainer who runs this repository alone, with AI agents doing the implementation
          work. There is one of them, and they review everything that ships.
        </p>
      </MockupSection>

      <MockupSection title="2. What is the problem">
        <p className="m-0 mb-1">
          Planning lives in terminal commands and repository files, so the state of an epic is only
          visible to whoever is at that terminal.
        </p>
        <AgentQuestionBlock
          question="Which of these is closest to the problem, as you experience it?"
          why="I can see three different problems in what you have told me so far, and the one you pick changes the rest of this document."
          options={[
            {
              label: 'I cannot tell which epic is waiting on me',
              detail: 'Six epics in flight, and the only way to find out is to run a command per epic.',
            },
            {
              label: 'The planning work itself is hard to do',
              detail: 'The artefacts are fine to read, but writing them with an agent in a terminal is slow.',
              selected: true,
            },
            {
              label: 'Nobody else can see the state of an epic',
              detail: 'Reviewing or discussing an epic means sending files around.',
            },
          ]}
          ownAnswerPlaceholder="Or write it in your own words…"
        />
        <p className="m-0 text-[11.5px] text-[var(--cad-ink-3)]">
          3 more sections are written from the answers you give here. Nothing else in the document is
          filled in yet.
        </p>
      </MockupSection>

      <MockupSection title="3. Where and when it happens">
        <AgentAnsweredBlock
          question="Where are you when this bites?"
          answer="At my desk, every time I come back to the repo after a day of agents running."
          when="2H AGO"
        />
      </MockupSection>
    </>
  )
}

/** @riviere-role ui-component */
export function SolutionExplorationArtifact(): ReactElement {
  return (
    <>
      <MockupSection title="1. What the product could be" approval={<SectionApprovalRow approved />}>
        <p className="m-0">
          Three shapes were considered. The four product risks are assessed under each one, and only
          the concept you choose is carried into the PRD.
        </p>
      </MockupSection>

      <MockupSection title="2. The options">
        <div className="my-2 space-y-2">
          <div className="rounded-cad border border-[var(--cad-line)] bg-white p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-[var(--cad-ink)]">
                A richer terminal dashboard
              </span>
              <Button variant="secondary" size="sm">
                Choose this
              </Button>
            </div>
            <p className="m-0 mt-1 text-[11.5px] text-[var(--cad-ink-2)]">
              One command prints every epic and its stage. Value is high, usability is low, and it
              does nothing for discussing an artifact.
            </p>
          </div>
          <div className="rounded-cad border-2 border-[var(--cad-blue)] bg-[var(--cad-blue)]/8 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-[var(--cad-ink)]">
                A web workspace per epic
              </span>
              <StatusSignal label="THIS IS THE ONE YOU PICKED" tone="cobalt" />
            </div>
            <p className="m-0 mt-1 text-[11.5px] text-[var(--cad-ink-2)]">
              The artifact, the questions the agent needs answered and the workflow stage all live on
              one page. Value and usability are high, feasibility needs the answer below.
            </p>
          </div>
          <div className="rounded-cad border border-[var(--cad-line)] bg-white p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-[var(--cad-ink)]">
                Only GitHub projects
              </span>
              <Button variant="secondary" size="sm">
                Choose this
              </Button>
            </div>
            <p className="m-0 mt-1 text-[11.5px] text-[var(--cad-ink-2)]">
              Every epic becomes a project board. Cheap to build, but the planning artefacts do not
              fit in it and the workflow goes back into your head.
            </p>
          </div>
        </div>
        <AgentQuestionBlock
          question="Does the workspace have to run the agent, or can it only ever queue work?"
          why="This is the one open feasibility question on the concept you picked. Answer it and I can close this stage."
          options={[
            {
              label: 'The workspace runs the agent',
              detail: 'Answering a question on the page gets an answer back on the page.',
            },
            {
              label: 'The workspace only queues work',
              detail: 'You answer on the page, and nothing happens until someone runs a command.',
            },
          ]}
          ownAnswerPlaceholder="Or write it in your own words…"
        />
      </MockupSection>
    </>
  )
}

/** @riviere-role ui-component */
export function PrdDraftingArtifact(): ReactElement {
  return (
    <>
      <MockupSection title="1. Problem summary" approval={<SectionApprovalRow approved />}>
        <p className="m-0">
          Planning state is invisible outside a terminal, so a maintainer running six epics cannot
          tell which one is waiting on them.
        </p>
      </MockupSection>

      <MockupSection title="2. Product decision">
        <p className="m-0">
          Each epic gets a workspace. The page shows the artifact being written, the questions the
          agent still needs answered, and the workflow stage the epic is in.
        </p>
        <AgentProposalBlock
          passage="The workspace is the only place planning happens, so a terminal is never required to see or approve a stage."
          reason="Your answer on feasibility implies this. Take it, change it, or leave it out and the PRD stays silent on it."
        />
      </MockupSection>

      <MockupSection title="3. Requirements">
        <ul className="m-0 list-disc space-y-1 pl-4">
          <li>The page states the stage the epic is in and what that stage is waiting for.</li>
          <li>A question from the agent is answered on the page, not in a terminal.</li>
          <li>Approving a stage records who approved it and when.</li>
        </ul>
      </MockupSection>

      <MockupSection title="4. Non-goals">
        <p className="m-0 flex items-center gap-2 text-[var(--cad-ink-3)]">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--cad-blue)]" />
          The agent is writing this section now.
        </p>
      </MockupSection>
    </>
  )
}

/** @riviere-role ui-component */
export function PrdApprovalArtifact(): ReactElement {
  return (
    <>
      <MockupSection title="1. Problem summary" approval={<SectionApprovalRow approved />}>
        <p className="m-0">
          Planning state is invisible outside a terminal, so a maintainer running six epics cannot
          tell which one is waiting on them.
        </p>
      </MockupSection>

      <MockupSection title="2. Product decision" approval={<SectionApprovalRow approved />}>
        <p className="m-0">
          Each epic gets a workspace. The page shows the artifact being written, the questions the
          agent still needs answered, and the workflow stage the epic is in.
        </p>
      </MockupSection>

      <MockupSection title="3. Requirements" approval={<SectionApprovalRow approved={false} />}>
        <ul className="m-0 list-disc space-y-1 pl-4">
          <li>The page states the stage the epic is in and what that stage is waiting for.</li>
          <li>A question from the agent is answered on the page, not in a terminal.</li>
          <li>Approving a stage records who approved it and when.</li>
        </ul>
        <p className="m-0 mt-2 text-[11.5px] text-[var(--cad-amber)]">
          You have a comment open on the third requirement, so this section cannot be approved yet.
        </p>
      </MockupSection>

      <AgentChecklistBlock
        checks={[
          { label: 'The problem definition is approved', passed: true },
          { label: 'The solution exploration is approved', passed: true },
          { label: 'The selected concept is the one recorded here', passed: true },
          { label: 'Every requirement traces to the approved exploration', passed: true },
          { label: 'Success criteria are observable', passed: true },
          { label: 'No delivery milestones in the PRD', passed: true },
          { label: 'No architecture decisions outside the questions', passed: false },
        ]}
      />
    </>
  )
}

/** @riviere-role ui-component */
export function ArchitectureDraftingArtifact(): ReactElement {
  return (
    <>
      <MockupSection title="1. Context" approval={<SectionApprovalRow approved={false} />}>
        <p className="m-0">
          The PRD asks for a workspace that states a stage and takes an answer on the page. This
          document names what owns that behaviour.
        </p>
      </MockupSection>

      <MockupSection title="2. Where the pieces sit">
        <AgentDiagramBlock caption="The workspace asks the BFF, the BFF reads the planning packages, the packages read the git files." />
        <p className="m-0">
          The stage machine belongs to the planning packages, and the BFF is the only process that
          reads them for the web app.
        </p>
      </MockupSection>

      <MockupSection title="3. The question this section cannot answer">
        <p className="m-0 mb-1">
          Whether the BFF may run the agent is a product decision, and the PRD left it open rather
          than guessing. Until it is answered, nothing below can be written.
        </p>
        <AgentQuestionBlock
          question="May the BFF start the planning agent?"
          why="If it may not, this architecture has to describe a queue instead, and every stage becomes a two-process handover."
          options={[
            { label: 'Yes, the BFF may run it', detail: 'The agent runs in the factory process.' },
            {
              label: 'No, it may only queue work',
              detail: 'A separate process picks the work up, whenever that happens.',
            },
          ]}
          ownAnswerPlaceholder="Or write it in your own words…"
        />
      </MockupSection>
    </>
  )
}
