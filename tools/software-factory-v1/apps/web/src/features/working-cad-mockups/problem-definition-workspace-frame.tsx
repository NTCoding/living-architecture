import { useState, type ReactElement, type ReactNode } from 'react'
import { Button, StatusSignal } from '../../design-system/primitives'

const STAGE_LABELS = [
  'Problem definition',
  'Solution exploration',
  'PRD',
  'Architecture',
  'Dogfooding',
  'Delivery planning',
  'Task creation',
  'Planning complete',
]

/** @riviere-role ui-component */
export interface SubmittedAnswerItem {
  readonly code: string
  readonly shortLabel: string
  readonly question: string
  readonly answer: string
}

function StageRailFirstStep(): ReactElement {
  return (
    <nav
      aria-label="Problem definition stage rail"
      className="w-[206px] shrink-0 overflow-hidden rounded-cad border border-white/95 bg-[var(--cad-glass-hi)] shadow-xs"
    >
      <div className="flex h-9 items-center justify-between border-b border-[var(--cad-line-soft)] pr-2 pl-3 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-ink-2)] uppercase">
        <span>{`Stages (${String(STAGE_LABELS.length)})`}</span>
        <span className="grid h-[22px] w-[22px] place-items-center rounded-cad border border-[var(--cad-line)] text-[var(--cad-ink-2)]">
          ‹
        </span>
      </div>
      <ol className="m-0 list-none p-0">
        {STAGE_LABELS.map((label, index) => {
          const ordinal = index + 1
          const isCurrent = ordinal === 1
          const rowClasses = isCurrent
            ? 'bg-[var(--cad-blue)]/8 font-semibold text-[var(--cad-blue-ink)]'
            : 'text-[var(--cad-ink-2)]'
          return (
            <li
              key={label}
              className={`flex items-center justify-between border-b border-[var(--cad-line-soft)] px-2.5 py-1.5 text-[11.5px] last:border-b-0 ${rowClasses}`}
            >
              <span className="flex items-center gap-1.5">
                <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
                  {String(ordinal).padStart(2, '0')}
                </span>
                {label}
              </span>
              <span
                className={`font-mono text-[10.5px] ${
                  isCurrent ? 'text-[var(--cad-blue-ink)]' : 'text-[var(--cad-ink-2)]'
                }`}
              >
                {isCurrent ? '▶' : '·'}
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function ReadyQuestionnairePreview({
  answers,
  onSubmit,
}: Readonly<{
  readonly answers: readonly SubmittedAnswerItem[]
  readonly onSubmit: () => void
}>): ReactElement {
  return (
    <div className="cad-wait-sheet p-5">
      <div className="cad-prose-measure mx-auto">
        <h3 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
          Problem definition
        </h3>
        <p className="m-0 mb-5 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
          {`${String(answers.length)} questions · ${String(answers.length)} answered · ready to send`}
        </p>

        <div className="space-y-4">
          {answers.map((item) => (
            <div key={item.code}>
              <div className="mb-1 flex items-center gap-2">
                <span className="font-mono text-[10.5px] font-semibold text-[var(--cad-blue-ink)]">
                  {item.code}
                </span>
                <span className="text-[13px] font-semibold text-[var(--cad-ink)]">
                  {item.question}
                </span>
              </div>
              <div className="rounded-cad border border-[var(--cad-line)] bg-white px-3 py-2 text-[13px] leading-relaxed text-[var(--cad-ink)]">
                {item.answer}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-end">
          <Button variant="primary" size="md" onClick={onSubmit}>
            Send the answers
          </Button>
        </div>
      </div>
    </div>
  )
}

/** @riviere-role ui-component */
export function ProblemDefinitionWorkspaceFrame({
  answers,
  children,
}: Readonly<{
  readonly answers: readonly SubmittedAnswerItem[]
  readonly children: ReactNode
}>): ReactElement {
  const [phase, setPhase] = useState<'working' | 'answering'>('working')

  return (
    <div className="flex items-start gap-3">
      <StageRailFirstStep />
      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-3 py-2">
          <div className="flex items-center gap-2.5">
            <StatusSignal
              label={`STAGE 1 OF ${String(STAGE_LABELS.length)} · PROBLEM DEFINITION · PREPARING`}
              tone={phase === 'working' ? 'cobalt' : 'amber'}
            />
            <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
              {phase === 'working'
                ? `AI processing ${String(answers.length)} answers`
                : `${String(answers.length)} of ${String(answers.length)} answered`}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
              problem-definition.md
            </span>
            <button
              type="button"
              onClick={() => {
                setPhase((current) => (current === 'working' ? 'answering' : 'working'))
              }}
              className="cursor-pointer rounded-cad border border-[var(--cad-line)] bg-white px-2.5 py-1 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-ink)] uppercase hover:border-[var(--cad-blue)]"
            >
              {phase === 'working' ? 'Replay submit' : 'Show working state'}
            </button>
          </div>
        </div>

        {phase === 'working' ? (
          children
        ) : (
          <ReadyQuestionnairePreview
            answers={answers}
            onSubmit={() => {
              setPhase('working')
            }}
          />
        )}
      </div>
    </div>
  )
}
