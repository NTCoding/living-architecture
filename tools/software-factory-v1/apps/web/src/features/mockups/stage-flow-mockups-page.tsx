import type { ReactElement } from 'react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Button,
  GlassPanel,
  NotifyAgentButton,
  type NotifyAgentState,
  WorkingIndicator,
} from '../../design-system/primitives'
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
    quote: 'Nothing in the repository says which epic is waiting on the maintainer',
    status: 'open',
    messages: 2,
    lastReply: 'JUST NOW',
    unread: 1,
    you: 'That sentence is a claim about the product. Say what I cannot do instead.',
    agent: 'Changed to what you cannot do. I also want your ruling on the wording before I touch the section again.',
    options: [
      { label: 'Nothing tells me which epic is waiting', detail: 'Names the thing you cannot do.' },
      { label: 'I have to run a command per epic', detail: 'Names the cost instead.' },
    ],
  },
  {
    id: 'C-02',
    quote: 'The maintainer who runs this repository alone',
    status: 'resolved',
    messages: 2,
    lastReply: 'YESTERDAY',
    unread: 0,
    you: 'Name the person, not the role.',
    agent: 'Named. Resolve this when you are happy.',
  },
]

const NO_THREADS: readonly MockupThread[] = []

const EDIT_THREADS: readonly MockupThread[] = [
  {
    id: 'C-03',
    quote: 'Nothing in the repository says which epic is waiting on the maintainer',
    status: 'open',
    messages: 2,
    lastReply: 'JUST NOW',
    unread: 1,
    you: 'I edited section 2. Read the diff.',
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
            <h3 className="m-0 mb-2 text-[13px] font-semibold text-[var(--cad-ink)]">{question}</h3>
            <AnswerBox answer={isAnswered ? answer : undefined} placeholder="Your answer" />
          </section>
        )
      })}
      <div className="flex items-center justify-end">
        <Button variant="primary" size="md" disabled={answered < QUESTIONS.length}>
          Send the answers
        </Button>
      </div>
    </>
  )
}

const FOLLOW_UP_QUESTIONS = [
  'Who signs off a change to this repository?',
  'How often do the 6 epics change stage in a week?',
]

function FollowUpRound(): ReactElement {
  return (
    <>
      <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
        Problem definition
      </h2>
      <p className="m-0 mb-4 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
        Round 2 · the agent needs 2 more answers before it writes the draft
      </p>

      <div className="mb-6 flex items-center justify-between gap-3 rounded-cad border border-[var(--cad-line-soft)] px-3 py-2">
        <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
          Round 1 · 4 answers sent
        </span>
        <span className="font-mono text-[11px] text-[var(--cad-ink-3)]">▸</span>
      </div>

      {FOLLOW_UP_QUESTIONS.map((question) => (
        <section key={question} className="mb-6 last:mb-0">
          <h3 className="m-0 mb-2 text-[13px] font-semibold text-[var(--cad-ink)]">{question}</h3>
          <AnswerBox answer={undefined} placeholder="Your answer" />
        </section>
      ))}

      <div className="flex items-center justify-end">
        <Button variant="primary" size="md" disabled>
          Send the answers
        </Button>
      </div>
    </>
  )
}

function WritingState(): ReactElement {
  return (
    <>
      <h2 className="m-0 mb-4 font-head text-[17px] font-bold text-[var(--cad-ink)]">
        Problem definition
      </h2>
      <div className="rounded-cad border border-[var(--cad-blue)]/40 bg-[var(--cad-blue)]/6 p-3">
        <WorkingIndicator label="Writing the draft" />
        <p className="m-0 mt-2 text-[12px] leading-relaxed text-[var(--cad-ink-2)]">
          The agent has what it needs, so it writes the draft. Anything it had to interpret comes
          back to you as a comment on that passage.
        </p>
      </div>
    </>
  )
}

function WrittenDocument(): ReactElement {
  return (
    <>
      <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
        Problem definition
      </h2>
      <p className="m-0 mb-4 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
        Written from your 6 answers
      </p>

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

    </>
  )
}

/** @riviere-role ui-page */
export function StageFlowMockupsPage(): ReactElement {
  const [searchParams] = useSearchParams()
  const step = Number(searchParams.get('step') ?? '1')
  const [notifyPressed, setNotifyPressed] = useState(false)

  const steps = [
    {
      ordinal: 1,
      body: <Questionnaire answered={0} />,
      threads: NO_THREADS,
    },
    {
      ordinal: 2,
      body: <Questionnaire answered={2} />,
      threads: NO_THREADS,
    },
    {
      ordinal: 3,
      body: <Questionnaire answered={4} />,
      threads: NO_THREADS,
    },
    {
      ordinal: 4,
      body: <FollowUpRound />,
      threads: NO_THREADS,
    },
    {
      ordinal: 5,
      body: <WritingState />,
      threads: NO_THREADS,
    },
    {
      ordinal: 6,
      body: <WrittenDocument />,
      threads: COMMENT_THREADS,
    },
    {
      ordinal: 7,
      body: <WrittenDocument />,
      threads: EDIT_THREADS,
    },
    {
      ordinal: 8,
      body: <WrittenDocument />,
      threads: EDIT_THREADS,
    },
  ]

  const current = steps.find((candidate) => candidate.ordinal === step) ?? steps[0]
  if (current === undefined) {
    return <GlassPanel padding="md">No step</GlassPanel>
  }

  const notifyState: NotifyAgentState =
    current.ordinal === 7 && !notifyPressed ? 'waiting' : 'read'

  return (
    <section aria-label="Stage flow mockups" className="space-y-3">

      <div className="flex items-center gap-2.5">
        <MockupEpicBadge />
        <h1 className="m-0 font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
          Software Factory UX
        </h1>
      </div>

      <MockupWorkspace
        ordinal={1}
        label="Problem definition"
        notify={
          current.ordinal < 6 ? undefined : (
            <NotifyAgentButton state={notifyState} onNotify={() => { setNotifyPressed(true) }} />
          )
        }
        fileName="problem-definition.md"
        threads={current.threads}
        emptyMargin="NO COMMENTS YET. SELECT ANY TEXT ON THE PAGE TO START ONE."
      >
        {current.body}
      </MockupWorkspace>

      {current.ordinal !== 8 || current.threads[0] === undefined ? null : (
        <ThreadModal thread={current.threads[0]} open onOpenChange={() => undefined} />
      )}
    </section>
  )
}
