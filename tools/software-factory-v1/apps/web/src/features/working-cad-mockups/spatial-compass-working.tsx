import type { ReactElement } from 'react'
import type { SubmittedAnswerItem } from './problem-definition-workspace-frame'

function AzimuthCompassSvg(): ReactElement {
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <circle cx="32" cy="32" r="28" className="cad-wait-compass-outer" />
      <circle cx="32" cy="32" r="19" className="cad-wait-compass-inner" />
      <line x1="32" y1="2" x2="32" y2="9" stroke="var(--cad-ink-2)" strokeWidth="1.2" />
      <line x1="32" y1="55" x2="32" y2="62" stroke="var(--cad-ink-2)" strokeWidth="1.2" />
      <line x1="2" y1="32" x2="9" y2="32" stroke="var(--cad-ink-2)" strokeWidth="1.2" />
      <line x1="55" y1="32" x2="62" y2="32" stroke="var(--cad-ink-2)" strokeWidth="1.2" />
      <circle cx="32" cy="32" r="4.5" className="cad-wait-compass-core" />
    </svg>
  )
}

/** @riviere-role ui-component */
export function SpatialCompassWorking({
  answers,
}: Readonly<{ readonly answers: readonly SubmittedAnswerItem[] }>): ReactElement {
  return (
    <div
      data-working-surface="spatial-compass"
      aria-live="polite"
      className="cad-wait-sheet relative p-5"
    >
      <div aria-hidden="true" className="cad-prose-measure mx-auto opacity-45 select-none">
        <h3 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
          Problem definition
        </h3>
        <p className="m-0 mb-4 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
          4 answers submitted · Round 1
        </p>
        <div className="space-y-3">
          {answers.map((item) => (
            <div
              key={item.code}
              className="rounded-cad border border-[var(--cad-line-soft)] bg-white px-3 py-2"
            >
              <div className="text-[12px] font-semibold text-[var(--cad-ink)]">{item.question}</div>
              <p className="m-0 mt-0.5 text-[12px] text-[var(--cad-ink)]">{item.answer}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="cad-wait-veil absolute inset-0 flex items-center justify-center p-6">
        <div className="cad-wait-compass-card flex max-w-[440px] items-center gap-4 px-5 py-4">
          <AzimuthCompassSvg />
          <div className="min-w-0">
            <div className="font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-blue-ink)] uppercase">
              Stage 01 · Problem definition
            </div>
            <div className="mt-0.5 font-head text-[15px] font-bold text-[var(--cad-ink)]">
              Synthesising your 4 answers
            </div>
            <p className="m-0 mt-1 text-[12.5px] leading-snug text-[var(--cad-ink)]">
              Checking for missing detail before drafting the document. Any follow-up questions will
              open automatically.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
