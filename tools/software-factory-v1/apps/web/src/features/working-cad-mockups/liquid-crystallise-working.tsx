import type { ReactElement } from 'react'

const DRAFT_SKELETON_SECTIONS = [
  {
    title: '1. Who has the problem',
    widths: ['w-[92%]', 'w-[68%]'],
    delayClass: '',
  },
  {
    title: '2. What is the problem',
    widths: ['w-[96%]', 'w-[88%]', 'w-[54%]'],
    delayClass: 'cad-wait-crystal-delay-1',
  },
  {
    title: '3. Where and when it happens',
    widths: ['w-[84%]', 'w-[46%]'],
    delayClass: 'cad-wait-crystal-delay-2',
  },
  {
    title: '4. Why it matters',
    widths: ['w-[90%]', 'w-[62%]'],
    delayClass: 'cad-wait-crystal-delay-3',
  },
] as const

/** @riviere-role ui-component */
export function LiquidCrystalliseWorking(): ReactElement {
  return (
    <div
      data-working-surface="liquid-crystallise"
      aria-live="polite"
      className="cad-wait-sheet relative p-5"
    >
      <div className="cad-prose-measure relative mx-auto">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h3 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
              Problem definition
            </h3>
            <p className="m-0 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
              Crystallising from 4 answers
            </p>
          </div>

          <div className="cad-wait-crystal-capsule flex items-center gap-3 px-3.5 py-2">
            <span aria-hidden="true" className="cad-wait-liquid-lens" />
            <div>
              <div className="font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-blue-ink)] uppercase">
                AI Drafting
              </div>
              <div className="text-[12px] font-medium text-[var(--cad-ink)]">
                Processing 4 answers
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          {DRAFT_SKELETON_SECTIONS.map((section) => (
            <section key={section.title}>
              <h4 className="m-0 mb-2 border-b border-[var(--cad-line-soft)] pb-1 font-head text-[13.5px] font-semibold text-[var(--cad-ink)]">
                {section.title}
              </h4>
              <div className="space-y-2" aria-hidden="true">
                {section.widths.map((widthClass) => (
                  <div
                    key={`${section.title}-${widthClass}`}
                    className={`cad-wait-crystal-line ${section.delayClass} ${widthClass}`}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
