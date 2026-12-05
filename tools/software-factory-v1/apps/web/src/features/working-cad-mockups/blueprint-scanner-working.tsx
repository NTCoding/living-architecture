import type { ReactElement } from 'react'
import type { SubmittedAnswerItem } from './problem-definition-workspace-frame'

/** @riviere-role ui-component */
export function BlueprintScannerWorking({
  answers,
}: Readonly<{ readonly answers: readonly SubmittedAnswerItem[] }>): ReactElement {
  return (
    <div
      data-working-surface="blueprint-scanner"
      aria-live="polite"
      className="cad-wait-sheet"
    >
      <div className="cad-wait-navy-bar flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="flex h-3.5 items-end gap-0.5">
            <span className="cad-wait-eq-bar" />
            <span className="cad-wait-eq-bar" />
            <span className="cad-wait-eq-bar" />
          </span>
          <span className="font-mono text-[11px] font-semibold tracking-wider text-[var(--cad-navy-ink)] uppercase">
            Scanning 4 submitted answers
          </span>
        </div>
        <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-navy-muted-hi)] uppercase">
          Checking clarity · drafting problem definition
        </span>
      </div>

      <div className="p-4">
        <div className="cad-prose-measure mx-auto">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h3 className="m-0 font-head text-[17px] font-bold text-[var(--cad-ink)]">
              Problem definition
            </h3>
            <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-blue-ink)] uppercase">
              Round 1 locked · optical pass
            </span>
          </div>

          <div className="cad-wait-scan-canvas p-3.5">
            <div aria-hidden="true" className="cad-wait-laser-beam" />
            <div className="relative z-10 space-y-2.5">
              {answers.map((item, index) => (
                <div
                  key={item.code}
                  className="cad-wait-answer-locked flex items-start justify-between gap-3 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10.5px] font-semibold text-[var(--cad-blue-ink)]">
                        {item.code}
                      </span>
                      <span className="text-[12.5px] font-semibold text-[var(--cad-ink)]">
                        {item.question}
                      </span>
                    </div>
                    <p className="m-0 mt-1 text-[12.5px] leading-snug text-[var(--cad-ink)]">
                      {item.answer}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
                    {`Y:0${String((index + 1) * 21)}`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p className="m-0 mt-3 text-[12.5px] leading-normal text-[var(--cad-ink)]">
            Your answers stay visible while the agent checks for gaps and writes the initial draft.
            Follow-up questions appear here if anything needs clarification.
          </p>
        </div>
      </div>
    </div>
  )
}
