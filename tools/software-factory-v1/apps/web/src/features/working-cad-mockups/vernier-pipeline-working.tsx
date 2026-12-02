import type { ReactElement } from 'react'
import type { SubmittedAnswerItem } from './problem-definition-workspace-frame'

const PIPELINE_STEPS = [
  { code: '01', label: 'Answers received', state: 'done' },
  { code: '02', label: 'Checking gaps', state: 'active' },
  { code: '03', label: 'Drafting sections', state: 'pending' },
  { code: '04', label: 'Ready for review', state: 'pending' },
] as const

const VERNIER_TICKS = ['000', '020', '040', '060', '080', '100'] as const

const DATUM_CHIP_CLASSES = [
  'cad-wait-datum-chip',
  'cad-wait-datum-chip cad-wait-datum-chip-2',
  'cad-wait-datum-chip cad-wait-datum-chip-3',
  'cad-wait-datum-chip cad-wait-datum-chip-4',
] as const

type PipelineStepState = 'done' | 'active' | 'pending'

function stepBadgeTone(state: PipelineStepState): string {
  if (state === 'done') {
    return 'border-[var(--cad-teal)] bg-[var(--cad-teal)]/10 text-[var(--cad-teal-ink)]'
  }
  if (state === 'active') {
    return 'border-[var(--cad-blue)] bg-[var(--cad-navy)] text-[var(--cad-navy-ink)]'
  }
  return 'border-[var(--cad-line)] bg-white text-[var(--cad-ink-2)]'
}

function stepLabelTone(state: PipelineStepState): string {
  if (state === 'active') {
    return 'font-semibold text-[var(--cad-blue-ink)]'
  }
  return state === 'done' ? 'text-[var(--cad-ink)]' : 'text-[var(--cad-ink-2)]'
}

function stepStateWord(state: PipelineStepState): string {
  if (state === 'done') {
    return 'Done'
  }
  return state === 'active' ? 'Now' : 'Next'
}

/** @riviere-role ui-component */
export function VernierPipelineWorking({
  answers,
}: Readonly<{ readonly answers: readonly SubmittedAnswerItem[] }>): ReactElement {
  return (
    <div
      data-working-surface="vernier-pipeline"
      aria-live="polite"
      className="cad-wait-sheet p-5"
    >
      <div className="cad-prose-measure mx-auto space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <h3 className="m-0 font-head text-[17px] font-bold text-[var(--cad-ink)]">
              Problem definition
            </h3>
            <p className="m-0 mt-0.5 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
              Evaluating 4 answers against problem criteria
            </p>
          </div>
          <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-blue-ink)] uppercase">
            Active pass
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="cad-wait-vernier-track">
            <div className="cad-wait-vernier-slider-wrap">
              <div className="cad-wait-vernier-caliper" />
            </div>
            <div className="relative z-10 flex h-full items-center justify-between px-2.5 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
              {VERNIER_TICKS.map((tick) => (
                <span key={tick}>{tick}</span>
              ))}
            </div>
          </div>
          <div className="cad-wait-bus-rail" aria-hidden="true">
            <div className="cad-wait-bus-packet" />
          </div>
        </div>

        <ol className="m-0 grid list-none grid-cols-4 gap-2 p-0">
          {PIPELINE_STEPS.map((step) => (
            <li
              key={step.code}
              className="rounded-cad border border-[var(--cad-line-soft)] bg-[var(--cad-paper)]/60 p-2.5"
            >
              <div className="flex items-center gap-1.5">
                <span
                  className={`inline-flex h-[18px] min-w-[22px] items-center justify-center rounded-cad border px-1 font-mono text-[10.5px] font-semibold ${stepBadgeTone(step.state)}`}
                >
                  {step.code}
                </span>
                <span className={`font-mono text-[10.5px] uppercase ${stepLabelTone(step.state)}`}>
                  {stepStateWord(step.state)}
                </span>
              </div>
              <div className={`mt-1.5 text-[12px] ${stepLabelTone(step.state)}`}>{step.label}</div>
            </li>
          ))}
        </ol>

        <div className="grid grid-cols-4 gap-2">
          {answers.map((item, index) => (
            <div
              key={item.code}
              className={`${DATUM_CHIP_CLASSES[index] ?? 'cad-wait-datum-chip'} px-2.5 py-2`}
            >
              <div className="font-mono text-[10.5px] font-semibold text-[var(--cad-blue-ink)]">
                {`${item.code} · ${item.shortLabel}`}
              </div>
              <div className="mt-0.5 truncate text-[11.5px] text-[var(--cad-ink)]">
                {item.answer}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
