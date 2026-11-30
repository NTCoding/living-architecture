import type { ReactElement } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button, GlassPanel } from '../../design-system/primitives'
import { AnswerBox, MockupSection } from './mockup-artifact-blocks'
import { ThreadModal, type MockupThread } from './mockup-thread-card'
import { MockupEpicBadge, MockupWorkspace } from './mockup-workspace-shell'

const QUESTIONS = [
  'Who has the problem?',
  'What is the problem?',
  'Where and when does it happen?',
  'Why does it matter?',
]

const EXAMPLE_ANSWERS = [
  'Example answer for layout only. It runs to 3 lines, because the box grows with what you write and a problem statement rarely fits in one sentence.',
  'Example answer for layout only. A long answer takes the box to 5 or 6 lines, and the box grows as you type rather than scrolling inside a fixed height.',
  undefined,
  undefined,
]

const COMMENT_THREADS: readonly MockupThread[] = [
  {
    id: 'C-01',
    anchor: 'section 2',
    status: 'open',
    you: 'That sentence is a claim about the product. Say what I cannot do instead.',
    agent: 'Changed to what you cannot do. I also want your ruling on the wording before I touch the section again.',
    options: [
      { label: 'Nothing tells me which epic is waiting', detail: 'Names the thing you cannot do.' },
      { label: 'I have to run a command per epic', detail: 'Names the cost instead.' },
    ],
  },
  {
    id: 'C-02',
    anchor: 'section 1',
    status: 'resolved',
    you: 'Name the person, not the role.',
    agent: 'Named. Resolve this when you are happy.',
  },
]

const NO_THREADS: readonly MockupThread[] = []

const EDIT_THREADS: readonly MockupThread[] = [
  {
    id: 'C-03',
    anchor: 'your edit to section 2',
    status: 'open',
    you: 'Notify the agent about the 3 changes on this page.',
    agent:
      'I read the diff. Section 2 no longer says what your second answer says. Does that answer still stand?',
    options: [
      { label: 'The answer still stands', detail: 'The edit was only wording.' },
      { label: 'The answer is out of date', detail: 'Ask the question again.' },
    ],
  },
]



function Questionnaire({ answered }: Readonly<{ readonly answered: number }>): ReactElement {
  return (
    <>
      <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
        Problem definition
      </h2>
      <p className="m-0 mb-6 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
        {`${String(QUESTIONS.length)} questions · ${String(answered)} answered · answer them in any order`}
      </p>

      {QUESTIONS.map((question, index) => {
        const answer = EXAMPLE_ANSWERS[index]
        const isAnswered = index < answered && answer !== undefined
        return (
          <section key={question} className="mb-7 last:mb-0">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="m-0 text-[13px] font-semibold text-[var(--cad-ink)]">{question}</h3>
              <span className="font-mono text-[9.5px] text-[var(--cad-ink-3)]">
                {isAnswered ? 'ANSWERED' : 'NOT ANSWERED'}
              </span>
            </div>
            <AnswerBox answer={isAnswered ? answer : undefined} placeholder="Your answer" />
            <div className="mt-2 flex items-center justify-end gap-3">
              {isAnswered ? (
                <>
                  <span className="font-mono text-[10px] text-[var(--cad-blue)]">EDIT ANSWER</span>
                  <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">CLEAR</span>
                </>
              ) : (
                <Button variant="primary" size="sm">
                  Answer
                </Button>
              )}
            </div>
          </section>
        )
      })}
    </>
  )
}

function WritingState(): ReactElement {
  return (
    <>
      <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
        Problem definition
      </h2>
      <p className="m-0 mb-6 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
        4 questions answered · the agent is writing the first version
      </p>
      <div className="rounded-cad border border-[var(--cad-blue)]/40 bg-[var(--cad-blue)]/6 p-3">
        <div className="flex items-center gap-2">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--cad-blue)]" />
          <span className="text-[12.5px] font-semibold text-[var(--cad-ink)]">
            Writing section 2 of 4
          </span>
        </div>
        <p className="m-0 mt-2 text-[12px] text-[var(--cad-ink-2)]">
          The document is written from your 4 answers and nothing else. When it is done you get a
          comment from the agent on anything it had to interpret.
        </p>
      </div>
    </>
  )
}

function WrittenDocument({
  changedSinceAgentRead,
}: Readonly<{ readonly changedSinceAgentRead: boolean }>): ReactElement {
  const threads = changedSinceAgentRead ? EDIT_THREADS : COMMENT_THREADS
  const openCount = threads.filter((thread) => thread.status === 'open').length
  const blocked = openCount > 0

  return (
    <>
      <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
        Problem definition
      </h2>
      <p className="m-0 mb-4 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
        {changedSinceAgentRead
          ? '3 changes since the agent last read this'
          : 'Written from your 4 answers · first version'}
      </p>

      {changedSinceAgentRead ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-cad border border-[var(--cad-amber)]/50 bg-[var(--cad-amber)]/6 px-3 py-2">
          <span className="text-[12px] text-[var(--cad-ink)]">
            The agent does not watch this page. Tell it when you have finished changing it.
          </span>
          <Button variant="secondary" size="sm">
            Notify the agent
          </Button>
        </div>
      ) : null}

      <MockupSection title="1. Who has the problem">
        <p className="m-0">
          The maintainer who runs this repository alone, with AI agents doing the implementation
          work.
        </p>
      </MockupSection>

      <MockupSection title="2. What is the problem">
        <p className="m-0">
          Six epics are in flight at once and the state of each one lives in a file that only a
          command can read.{' '}
          <span className="rounded-cad bg-[var(--cad-blue)]/12 px-0.5">
            Nothing in the repository says which epic is waiting on the maintainer.
          </span>
        </p>
      </MockupSection>

      <MockupSection title="3. Where and when it happens">
        <p className="m-0">
          At the maintainer's desk, at the start of a session, after the agents have run overnight.
        </p>
      </MockupSection>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-paper)]/70 px-3 py-2.5">
        <div>
          <div className="text-[12.5px] font-semibold text-[var(--cad-ink)]">
            {blocked ? 'This stage cannot be approved yet.' : 'This stage can be approved.'}
          </div>
          <div className="text-[11px] text-[var(--cad-ink-2)]">
            {blocked
              ? `${String(openCount)} open comment. The domain refuses the approval while one is open.`
              : 'Approving records who approved it and moves the epic to stage 2.'}
          </div>
        </div>
        <Button variant="primary" size="sm" disabled={blocked}>
          Approve problem definition
        </Button>
      </div>
    </>
  )
}

/** @riviere-role ui-page */
export function StageFlowMockupsPage(): ReactElement {
  const [searchParams] = useSearchParams()
  const step = Number(searchParams.get('step') ?? '1')

  const steps = [
    {
      ordinal: 1,
      theAgent: 'Asked its 4 starting questions',
      you: 'Answer them in any order',
      then: 'It writes the document from your answers',
      label: 'The 4 starting questions',
      body: <Questionnaire answered={0} />,
      threads: NO_THREADS,
      openComments: 0,
    },
    {
      ordinal: 2,
      theAgent: 'Asked its 4 starting questions',
      you: 'Finish the 2 you have left',
      then: 'It writes the document from your answers',
      label: 'Two answered, boxes grown',
      body: <Questionnaire answered={2} />,
      threads: NO_THREADS,
      openComments: 0,
    },
    {
      ordinal: 3,
      theAgent: 'Read all 4 answers and started writing',
      you: 'Nothing',
      then: 'The first version appears, with its comments',
      label: 'All answered, the agent writes',
      body: <WritingState />,
      threads: NO_THREADS,
      openComments: 0,
    },
    {
      ordinal: 4,
      theAgent: 'Wrote the first version and commented on section 2',
      you: 'Read it and answer its comment',
      then: 'Approval needs every comment resolved',
      label: 'The agent proposes in a comment',
      body: <WrittenDocument changedSinceAgentRead={false} />,
      threads: COMMENT_THREADS,
      openComments: 1,
    },
    {
      ordinal: 5,
      theAgent: 'Read the diff after you notified it',
      you: 'Answer its comment about your edit',
      then: 'Approval needs every comment resolved',
      label: 'You edit it and tell the agent',
      body: <WrittenDocument changedSinceAgentRead />,
      threads: EDIT_THREADS,
      openComments: 1,
    },
    {
      ordinal: 6,
      theAgent: 'Read the diff after you notified it',
      you: 'Answer its comment in the modal',
      then: 'Approval needs every comment resolved',
      label: 'One comment opened full size',
      body: <WrittenDocument changedSinceAgentRead />,
      threads: EDIT_THREADS,
      openComments: 1,
    },
  ]

  const current = steps.find((candidate) => candidate.ordinal === step) ?? steps[0]
  if (current === undefined) {
    return <GlassPanel padding="md">No step</GlassPanel>
  }

  return (
    <section aria-label="Stage flow mockups" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <MockupEpicBadge />
          <h1 className="m-0 font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
            Software Factory UX
          </h1>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[9.5px] tracking-wider text-[var(--cad-ink-3)] uppercase">
            Mockup steps
          </span>
          {steps.map((candidate) => (
            <Link
              key={candidate.ordinal}
              to={`/__mockups/stage-flow?step=${String(candidate.ordinal)}`}
              title={candidate.label}
              className={`grid h-5 w-5 place-items-center rounded-cad border font-mono text-[10px] no-underline ${
                candidate.ordinal === current.ordinal
                  ? 'border-[var(--cad-blue)] bg-[var(--cad-blue)] font-semibold text-white'
                  : 'border-[var(--cad-line)] text-[var(--cad-ink-2)] hover:border-[var(--cad-blue)]'
              }`}
            >
              {candidate.ordinal}
            </Link>
          ))}
        </div>
      </div>

      <MockupWorkspace
        ordinal={1}
        label="Problem definition"
        theAgent={current.theAgent}
        you={current.you}
        then={current.then}
        openComments={current.openComments}
        fileName="problem-definition.md"
        threads={current.threads}
        emptyMargin="NO COMMENTS YET. SELECT ANY TEXT ON THE PAGE TO START ONE."
      >
        {current.body}
      </MockupWorkspace>

      {current.ordinal !== 6 || current.threads[0] === undefined ? null : (
        <ThreadModal thread={current.threads[0]} open onOpenChange={() => undefined} />
      )}
    </section>
  )
}
