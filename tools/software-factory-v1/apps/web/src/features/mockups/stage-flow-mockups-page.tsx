import type { ReactElement } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button, GlassPanel, StatusSignal } from '../../design-system/primitives'
import { AgentQuestionBlock, MockupSection } from './mockup-artifact-blocks'

const ANSWERED = [
  {
    question: 'Who has the problem?',
    answer:
      'Me. I run this repository on my own and the agents do the implementation work. There is nobody else who needs to look at the plan, so the problem is mine to carry rather than something a team shares.',
  },
  {
    question: 'What is the problem?',
    answer:
      'Six epics are in flight at once and the state of each one lives in a file that I have to read with a command. I cannot see, from anywhere, which epic is waiting on me, so I work on whichever one I remember instead of the one that is stuck.',
  },
  {
    question: 'Where and when does it happen?',
    answer:
      'At my desk, at the start of a session. The agents have been running overnight and I have to work out what changed, which is when I notice I have lost track.',
  },
]

const OPEN_QUESTION = {
  question: 'Which of those six epics is the one that keeps getting missed?',
  why: 'You said you work on whichever one you remember. Name the one that gets missed and I can say what it is about it that makes it easy to forget.',
}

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

function AnsweredAnswer({
  question,
  answer,
}: Readonly<{ readonly question: string; readonly answer: string }>): ReactElement {
  return (
    <div className="my-3 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-paper)]/70 p-2.5">
      <div className="mb-1 text-[11.5px] font-medium text-[var(--cad-ink-2)]">{question}</div>
      <p className="m-0 whitespace-pre-line text-[12.5px] text-[var(--cad-ink)]">{answer}</p>
    </div>
  )
}

function Questionnaire({
  answered,
  withFollowUp,
}: Readonly<{ readonly answered: number; readonly withFollowUp: boolean }>): ReactElement {
  return (
    <>
      <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
        Problem definition
      </h2>
      <p className="m-0 mb-4 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
        The agent asks one question at a time · it writes the document once you have answered them
      </p>

      {ANSWERED.slice(0, answered).map((entry) => (
        <AnsweredAnswer key={entry.question} question={entry.question} answer={entry.answer} />
      ))}

      {withFollowUp ? (
        <div className="my-2 flex items-center gap-2 rounded-cad border border-[var(--cad-blue)]/40 bg-[var(--cad-blue)]/6 px-2 py-1.5">
          <StatusSignal label="FOLLOW UP" tone="cobalt" />
          <span className="text-[11.5px] text-[var(--cad-ink-2)]">
            Your first answer raised this one, so the questionnaire is longer than the 3 the agent
            started with.
          </span>
        </div>
      ) : null}

      <AgentQuestionBlock
        position={`QUESTION ${String(answered + 1)} · ${withFollowUp ? 'ASKED BECAUSE OF THE LAST ANSWER' : 'FROM THE STAGE'}`}
        question={OPEN_QUESTION.question}
        why={OPEN_QUESTION.why}
        rows={3}
        options={[
          { label: 'Éclair Filters', detail: 'It is the one that sits at architecture drafting.' },
          { label: 'Cross-Repo Graph Linking', detail: 'It never leaves problem definition.' },
        ]}
        ownAnswerPlaceholder="Type your answer. It can be several sentences, and it can name more than one epic."
      />
    </>
  )
}

function AnswersPanel({ changedSince }: Readonly<{ readonly changedSince: boolean }>): ReactElement {
  return (
    <div className="mt-4 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-paper)]/70 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono text-[9.5px] tracking-wider text-[var(--cad-ink-3)] uppercase">
          What this document was built from
        </span>
        <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">5 ANSWERS</span>
      </div>
      {changedSince ? (
        <div className="mb-2 rounded-cad border border-[var(--cad-amber)]/50 bg-[var(--cad-amber)]/6 p-2">
          <StatusSignal label="THE DOCUMENT CHANGED AFTER THESE WERE ANSWERED" tone="amber" />
          <p className="m-0 mt-1 text-[11.5px] text-[var(--cad-ink)]">
            You rewrote section 2 an hour after answering question 2. The agent re-read the change
            and says answer 2 no longer describes what section 2 now claims.
          </p>
        </div>
      ) : null}
      <ol className="m-0 list-none space-y-1 p-0">
        {ANSWERED.map((entry, index) => (
          <li key={entry.question} className="flex items-start gap-2 text-[11.5px]">
            <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">
              A{String(index + 1)}
            </span>
            <span className="text-[var(--cad-ink-2)]">
              {entry.question}
              {changedSince && index === 1 ? (
                <span className="ml-1 font-mono text-[10px] font-semibold text-[var(--cad-amber)]">
                  OUT OF DATE
                </span>
              ) : null}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function WrittenDocument({
  openComments,
  changedSince,
}: Readonly<{ readonly openComments: number; readonly changedSince: boolean }>): ReactElement {
  const blocked = openComments > 0 || changedSince
  return (
    <>
      <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
        Problem definition
      </h2>
      <p className="m-0 mb-4 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
        Written by the agent from your answers · you can edit it, and it notices when you do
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
        {changedSince ? (
          <p className="m-0 mt-2 rounded-cad border border-[var(--cad-amber)]/50 bg-[var(--cad-amber)]/6 px-2 py-1.5 text-[11.5px] text-[var(--cad-ink)]">
            You wrote this sentence after answering the questionnaire. The agent has read it and
            asked about it in section 3.
          </p>
        ) : null}
        {openComments === 0 ? null : (
          <div className="mt-2 rounded-cad border border-[var(--cad-amber)]/50 bg-[var(--cad-amber)]/6 p-2">
            <div className="mb-1 flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold text-[var(--cad-amber)]">
                C-01 · ON THE HIGHLIGHTED SENTENCE
              </span>
              <StatusSignal label="OPEN" tone="amber" />
            </div>
            <p className="m-0 mb-1 text-[11.5px] text-[var(--cad-ink)]">
              <b>You:</b> That is a claim about the product. Say what I cannot do instead.
            </p>
            <p className="m-0 text-[11.5px] text-[var(--cad-ink-2)]">
              <b>Agent:</b> Changed to what you cannot do. Resolve this when you are happy with the
              sentence.
            </p>
          </div>
        )}
      </MockupSection>

      {changedSince ? (
        <MockupSection title="3. The agent's question about your edit">
          <AgentQuestionBlock
            position="FOLLOW UP · ASKED AFTER YOUR EDIT"
            question="Your sentence says nothing tells you which epic is waiting. Does answer 2 still describe the problem, or has it changed?"
            why="The document and the answer now say different things, and the stage cannot be approved until they agree."
            rows={3}
            options={[
              {
                label: 'Answer 2 still stands',
                detail: 'I am saying the same thing in different words.',
              },
              {
                label: 'Answer 2 is out of date',
                detail: 'Ask me the question again and I will answer it properly.',
              },
            ]}
            ownAnswerPlaceholder="Type your answer."
          />
        </MockupSection>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-paper)]/70 px-3 py-2">
        <div>
          <div className="text-[12.5px] font-semibold text-[var(--cad-ink)]">
            {blocked
              ? 'This stage cannot be approved yet.'
              : 'Every comment is resolved and the document matches your answers.'}
          </div>
          <div className="text-[11px] text-[var(--cad-ink-2)]">
            {blocked
              ? 'The domain refuses the approval while a comment is open or the agent has an unanswered question.'
              : 'Approving records who approved it and moves the epic to stage 2.'}
          </div>
        </div>
        <Button variant="primary" size="sm" disabled={blocked}>
          Approve problem definition
        </Button>
      </div>

      <AnswersPanel changedSince={changedSince} />
    </>
  )
}

/** @riviere-role ui-page */
export function StageFlowMockupsPage(): ReactElement {
  const [searchParams] = useSearchParams()
  const step = Number(searchParams.get('step') ?? '1')

  const steps = [
    { ordinal: 1, label: 'Question 1', body: <Questionnaire answered={0} withFollowUp={false} />, gate: 'The agent needs your answers', openComments: 0 },
    { ordinal: 2, label: 'Answer, then a follow up', body: <Questionnaire answered={3} withFollowUp />, gate: 'The agent needs your answers', openComments: 0 },
    { ordinal: 3, label: 'All answered, the agent writes', body: <Questionnaire answered={3} withFollowUp={false} />, gate: 'The agent is writing the first version', openComments: 0 },
    { ordinal: 4, label: 'You comment, approval is blocked', body: <WrittenDocument openComments={1} changedSince={false} />, gate: 'Waiting for you: 1 open comment', openComments: 1 },
    { ordinal: 5, label: 'You edit it, the agent re-checks', body: <WrittenDocument openComments={0} changedSince />, gate: 'The agent needs one answer about your edit', openComments: 0 },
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
      </div>
    </section>
  )
}
