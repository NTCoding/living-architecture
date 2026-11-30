import type { ReactElement } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button, GlassPanel, StatusSignal } from '../../design-system/primitives'
import { AgentAnsweredBlock, AgentQuestionBlock, MockupSection } from './mockup-artifact-blocks'

const QUESTIONS = [
  {
    question: 'Who has the problem?',
    answer: 'The maintainer who runs this repository alone, with AI agents doing the implementation.',
  },
  {
    question: 'What is the problem?',
    answer: 'Planning state lives in terminals and files, so six epics in flight means six commands.',
  },
  {
    question: 'Where and when does it bite?',
    answer: 'At my desk, every time I come back after a day of agents running.',
  },
  {
    question: 'Why does it matter?',
    answer: 'I cannot tell which epic is waiting on me, so the wrong one gets my attention.',
  },
  {
    question: 'What would a good outcome look like?',
    answer: 'One page per epic that says what stage it is in and what it needs from me.',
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
    { label: 'Problem definition', state: 'current' },
    { label: 'Solution exploration', state: 'locked' },
    { label: 'PRD drafting', state: 'locked' },
    { label: 'PRD approval', state: 'locked' },
    { label: 'Architecture drafting', state: 'locked' },
    { label: 'Architecture approval', state: 'locked' },
    { label: 'Dogfooding', state: 'locked' },
    { label: 'Delivery planning', state: 'locked' },
    { label: 'Task creation', state: 'locked' },
    { label: 'Planning complete', state: 'locked' },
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
        {rows.map((row, index) => (
          <li
            key={row.label}
            className={`flex items-center justify-between border-b border-[var(--cad-line-soft)] px-2.5 py-2 text-[12px] last:border-b-0 ${
              row.state === 'current'
                ? 'bg-[var(--cad-blue)]/8 font-semibold text-[var(--cad-blue)]'
                : 'text-[var(--cad-ink-3)]'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">
                {String(index + 1).padStart(2, '0')}
              </span>
              {row.label}
            </span>
            <span className="font-mono text-[10.5px]">
              {row.state === 'current' ? '▶' : '·'}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  )
}

function Questionnaire({ answered }: Readonly<{ readonly answered: number }>): ReactElement {
  const open = QUESTIONS[answered]
  return (
    <>
      <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
        Problem definition
      </h2>
      <p className="m-0 mb-4 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
        Question {answered + 1} of {QUESTIONS.length} · the document is written after this
      </p>

      {QUESTIONS.slice(0, answered).map((entry) => (
        <AgentAnsweredBlock
          key={entry.question}
          question={entry.question}
          answer={entry.answer}
          when={`Q${String(QUESTIONS.indexOf(entry) + 1)}`}
        />
      ))}

      {open === undefined ? (
        <div className="rounded-cad border border-[var(--cad-teal)]/40 bg-[var(--cad-teal)]/6 p-3">
          <StatusSignal label="ALL 5 ANSWERED" tone="teal" />
          <p className="m-0 mt-2 text-[12.5px] text-[var(--cad-ink)]">
            The agent is writing the first version of the problem definition from these answers. It
            asks nothing else until you read what it wrote.
          </p>
          <div className="mt-2 flex items-center gap-2 text-[11.5px] text-[var(--cad-ink-2)]">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--cad-blue)]" />
            Section 3 of 5 · non-goals and success criteria left
          </div>
        </div>
      ) : (
        <AgentQuestionBlock
          position={`Q · ${String(answered + 1)} OF ${String(QUESTIONS.length)}`}
          question={open.question}
          why="One question at a time, so the document is built from answers rather than guesses."
          options={[
            {
              label: 'This is the problem, as I experience it',
              detail: open.answer,
              selected: false,
            },
            {
              label: 'Partly, but the reason is different',
              detail: 'It is less about speed and more about being able to hand the epic over.',
            },
          ]}
          ownAnswerPlaceholder="Or write it in your own words…"
        />
      )}
    </>
  )
}

function WrittenDocument({ openComments }: Readonly<{ readonly openComments: number }>): ReactElement {
  const approveEnabled = openComments === 0
  return (
    <>
      <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
        Problem definition
      </h2>
      <p className="m-0 mb-4 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
        Written by the agent from your 5 answers · first version
      </p>

      <MockupSection title="1. Who has the problem">
        <p className="m-0">
          The maintainer who runs this repository alone, with AI agents doing the implementation.
        </p>
      </MockupSection>

      <MockupSection title="2. What is the problem">
        <p className="m-0">
          Planning state lives in terminals and files, so six epics in flight means six commands.{' '}
          <span className="rounded-cad bg-[var(--cad-blue)]/12 px-0.5">
            Nothing on a page tells me which epic is waiting on me.
          </span>
        </p>
        {openComments === 0 ? null : (
          <div className="mt-2 rounded-cad border border-[var(--cad-amber)]/50 bg-[var(--cad-amber)]/6 p-2">
            <div className="mb-1 flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold text-[var(--cad-amber)]">
                C-01 · ON THE HIGHLIGHTED SENTENCE
              </span>
              <StatusSignal label="OPEN" tone="amber" />
            </div>
            <p className="m-0 mb-1 text-[11.5px] text-[var(--cad-ink)]">
              <b>You:</b> That sentence is a product claim. Put it in non-goals or take it out.
            </p>
            <p className="m-0 text-[11.5px] text-[var(--cad-ink-2)]">
              <b>Agent:</b> You are right. The sentence is out of the problem definition, and I have
              written it into section 4 as a non-goal instead. Resolve this when you are happy.
            </p>
          </div>
        )}
      </MockupSection>

      <MockupSection title="3. Where and when it happens">
        <p className="m-0">At your desk, every time you come back after a day of agents running.</p>
      </MockupSection>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-paper)]/70 px-3 py-2">
        <div>
          <div className="text-[12.5px] font-semibold text-[var(--cad-ink)]">
            {approveEnabled
              ? 'Every comment is resolved. This stage can be approved.'
              : `${String(openComments)} open comment must be resolved before this stage can be approved.`}
          </div>
          <div className="text-[11px] text-[var(--cad-ink-2)]">
            {approveEnabled
              ? 'Approving records who approved it and moves the epic to stage 2.'
              : 'The domain refuses the approval while a thread is open, whatever the button looks like.'}
          </div>
        </div>
        <Button variant="primary" size="sm" disabled={!approveEnabled}>
          Approve problem definition
        </Button>
      </div>
    </>
  )
}

interface FlowStep {
  readonly ordinal: number
  readonly title: string
  readonly gate: string
  readonly openComments: number
  readonly body: ReactElement
}

/** @riviere-role ui-page */
export function StageFlowMockupsPage(): ReactElement {
  const [searchParams] = useSearchParams()
  const step = Number(searchParams.get('step') ?? '1')

  const steps: readonly FlowStep[] = [
    {
      ordinal: 1,
      title: 'Step 1 · the questionnaire, nothing written yet',
      gate: 'The agent needs your answers',
      openComments: 0,
      body: <Questionnaire answered={0} />,
    },
    {
      ordinal: 2,
      title: 'Step 2 · part way through the questionnaire',
      gate: 'The agent needs your answers',
      openComments: 0,
      body: <Questionnaire answered={3} />,
    },
    {
      ordinal: 3,
      title: 'Step 3 · all answered, the agent writes the first version',
      gate: 'The agent is writing',
      openComments: 0,
      body: <Questionnaire answered={5} />,
    },
    {
      ordinal: 4,
      title: 'Step 4 · you read it and comment, approval is blocked',
      gate: 'Waiting for you: 1 open comment',
      openComments: 1,
      body: <WrittenDocument openComments={1} />,
    },
    {
      ordinal: 5,
      title: 'Step 5 · every comment resolved, approval is available',
      gate: 'Waiting for you to approve',
      openComments: 0,
      body: <WrittenDocument openComments={0} />,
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
        <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">
          STATIC MOCKUP · {current.title.toUpperCase()}
        </span>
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

          <div className="flex flex-wrap items-center gap-2 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-3 py-2">
            <span className="font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
              The 5 steps
            </span>
            {steps.map((candidate) => (
              <Link
                key={candidate.ordinal}
                to={`/__mockups/stage-flow?step=${String(candidate.ordinal)}`}
                className={`rounded-cad border px-2 py-1 font-mono text-[10.5px] no-underline ${
                  candidate.ordinal === current.ordinal
                    ? 'border-[var(--cad-blue)] bg-[var(--cad-blue)]/8 font-semibold text-[var(--cad-blue)]'
                    : 'border-[var(--cad-line)] text-[var(--cad-ink-2)] hover:border-[var(--cad-blue)]'
                }`}
              >
                {candidate.ordinal}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
