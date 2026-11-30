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
    anchor: 'section 2',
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
    anchor: 'section 1',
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
    anchor: 'your edit to section 2',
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
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="m-0 text-[13px] font-semibold text-[var(--cad-ink)]">{question}</h3>
              <span className="font-mono text-[9.5px] text-[var(--cad-ink-3)]">
                {isAnswered ? 'ANSWERED' : 'NOT ANSWERED'}
              </span>
            </div>
            <AnswerBox answer={isAnswered ? answer : undefined} placeholder="Your answer" />
            <div className="mt-2 flex items-center justify-end">
              <Button variant="secondary" size="sm">
                Save answer
              </Button>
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
        <div className="flex items-center justify-between gap-3">
          <WorkingIndicator label="Writing the first version" />
          <span className="font-mono text-[10px] text-[var(--cad-ink-2)]">SECTION 2 OF 4</span>
        </div>
        <div className="mt-2.5 flex gap-1" aria-hidden="true">
          <span className="h-[4px] flex-1 rounded-full bg-[var(--cad-blue)]" />
          <span className="cad-working-bar h-[4px] flex-1 rounded-full" />
          <span className="h-[4px] flex-1 rounded-full bg-[var(--cad-line)]" />
          <span className="h-[4px] flex-1 rounded-full bg-[var(--cad-line)]" />
        </div>
        <p className="m-0 mt-2.5 text-[12px] text-[var(--cad-ink-2)]">
          The agent writes the document from your 4 answers. Anything it has to interpret comes back
          to you as a comment on that passage once the draft is ready.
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
        Written from your 4 answers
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
      label: 'The 4 starting questions',
      waiting: 'The agent needs your answers',
      body: <Questionnaire answered={0} />,
      threads: NO_THREADS,
      openComments: 0,
    },
    {
      ordinal: 2,
      label: 'Two answered, boxes grown',
      waiting: '2 questions left',
      body: <Questionnaire answered={2} />,
      threads: NO_THREADS,
      openComments: 0,
    },
    {
      ordinal: 3,
      label: 'All answered, the agent writes',
      working: true,
      waiting: 'Writing the first version',
      body: <WritingState />,
      threads: NO_THREADS,
      openComments: 0,
    },
    {
      ordinal: 4,
      label: 'The agent proposes in a comment',
      waiting: '1 open comment on section 2',
      body: <WrittenDocument />,
      threads: COMMENT_THREADS,
      openComments: 0,
    },
    {
      ordinal: 5,
      label: 'You edit it and tell the agent',
      waiting: 'You are editing the document',
      body: <WrittenDocument />,
      threads: EDIT_THREADS,
      openComments: 0,
    },
    {
      ordinal: 6,
      label: 'One comment opened full size',
      waiting: 'You are editing the document',
      body: <WrittenDocument />,
      threads: EDIT_THREADS,
      openComments: 0,
    },
  ]

  const current = steps.find((candidate) => candidate.ordinal === step) ?? steps[0]
  if (current === undefined) {
    return <GlassPanel padding="md">No step</GlassPanel>
  }

  const notifyState: NotifyAgentState =
    current.ordinal === 5 && !notifyPressed ? 'waiting' : 'read'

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
        waiting={current.waiting}
        working={current.working ?? false}
        notify={
          <NotifyAgentButton state={notifyState} onNotify={() => { setNotifyPressed(true) }} />
        }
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
