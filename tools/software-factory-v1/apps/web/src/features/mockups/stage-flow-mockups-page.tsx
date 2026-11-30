import type { ReactElement } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button, GlassPanel, StatusSignal } from '../../design-system/primitives'
import { AnswerBox, MockupSection, SectionApprovalRow } from './mockup-artifact-blocks'
import { ThreadMargin, ThreadModal, type MockupThread } from './mockup-thread-card'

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

function EpicBadge(): ReactElement {
  return (
    <span className="flex items-center gap-1 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--cad-navy)]">
      EP-15
      <span className="text-[var(--cad-ink-3)]">▾</span>
    </span>
  )
}

function StageRail(): ReactElement {
  const rows = [
    'Problem definition',
    'Solution exploration',
    'PRD drafting',
    'PRD approval',
    'Architecture drafting',
    'Architecture approval',
    'Dogfooding',
    'Delivery planning',
    'Task creation',
    'Planning complete',
  ]
  return (
    <nav
      aria-label="Mockup stage rail"
      className="w-[210px] shrink-0 overflow-hidden rounded-cad border border-white/95 bg-[var(--cad-glass-hi)] shadow-xs"
    >
      <div className="flex h-9 items-center border-b border-[var(--cad-line-soft)] px-3 font-mono text-[10px] font-semibold tracking-wider text-[var(--cad-ink-2)] uppercase">
        Stages (10)
      </div>
      <ol className="m-0 list-none p-0">
        {rows.map((label, index) => (
          <li
            key={label}
            className={`flex items-center justify-between border-b border-[var(--cad-line-soft)] px-2.5 py-2 text-[12px] last:border-b-0 ${
              index === 0
                ? 'bg-[var(--cad-blue)]/8 font-semibold text-[var(--cad-blue)]'
                : 'text-[var(--cad-ink-3)]'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">
                {String(index + 1).padStart(2, '0')}
              </span>
              {label}
            </span>
            <span className="font-mono text-[10.5px]">{index === 0 ? '▶' : '·'}</span>
          </li>
        ))}
      </ol>
    </nav>
  )
}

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

      <MockupSection title="1. Who has the problem" approval={<SectionApprovalRow approved />}>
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
      label: 'The 4 starting questions',
      gate: 'The agent needs your answers',
      body: <Questionnaire answered={0} />,
      threads: NO_THREADS,
      openComments: 0,
    },
    {
      ordinal: 2,
      label: 'Two answered, boxes grown',
      gate: 'The agent needs your answers',
      body: <Questionnaire answered={2} />,
      threads: NO_THREADS,
      openComments: 0,
    },
    {
      ordinal: 3,
      label: 'All answered, the agent writes',
      gate: 'The agent is writing the first version',
      body: <WritingState />,
      threads: NO_THREADS,
      openComments: 0,
    },
    {
      ordinal: 4,
      label: 'The agent proposes in a comment',
      gate: 'Waiting for you: 1 open comment',
      body: <WrittenDocument changedSinceAgentRead={false} />,
      threads: COMMENT_THREADS,
      openComments: 1,
    },
    {
      ordinal: 5,
      label: 'You edit it and tell the agent',
      gate: 'Waiting for you: the agent asked about your edit',
      body: <WrittenDocument changedSinceAgentRead />,
      threads: EDIT_THREADS,
      openComments: 1,
    },
    {
      ordinal: 6,
      label: 'One comment opened full size',
      gate: 'Waiting for you: the agent asked about your edit',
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
          <EpicBadge />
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

      <div className="flex items-start gap-3">
        <StageRail />

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusSignal label="STAGE 1 OF 10 · PROBLEM DEFINITION" tone="amber" />
              <span className="text-[12px] text-[var(--cad-ink-2)]">{current.gate}</span>
            </div>
            <div className="flex items-center gap-2">
              <StatusSignal
                label={`${String(current.openComments)} OPEN COMMENTS`}
                tone={current.openComments === 0 ? 'teal' : 'amber'}
              />
              <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">
                problem-definition.md
              </span>
            </div>
          </div>

          <GlassPanel elevated padding="md">
            <article className="cad-prose-measure mx-auto">{current.body}</article>
          </GlassPanel>
        </div>

        {current.threads.length === 0 ? (
          <div className="w-[260px] shrink-0">
            <div className="rounded-cad border border-dashed border-[var(--cad-line)] p-3 font-mono text-[10.5px] leading-relaxed text-[var(--cad-ink-3)]">
              NO COMMENTS YET. SELECT ANY TEXT ON THE PAGE TO START ONE.
            </div>
          </div>
        ) : (
          <ThreadMargin threads={current.threads} />
        )}
      </div>

      {current.ordinal !== 6 || current.threads[0] === undefined ? null : (
        <ThreadModal thread={current.threads[0]} open onOpenChange={() => undefined} />
      )}
    </section>
  )
}
