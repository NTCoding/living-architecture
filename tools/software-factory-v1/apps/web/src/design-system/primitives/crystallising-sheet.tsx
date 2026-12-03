import type { ReactElement } from 'react'

const SKELETON_LINES = [
  { widthClass: 'w-[92%]', waveClass: '' },
  { widthClass: 'w-[74%]', waveClass: 'cad-wait-crystal-delay-1' },
  { widthClass: 'w-[52%]', waveClass: 'cad-wait-crystal-delay-2' },
] as const

function SkeletonLines(): ReactElement {
  return (
    <div className="space-y-2" aria-hidden="true">
      {SKELETON_LINES.map((line) => (
        <div
          key={line.widthClass}
          className={`cad-wait-crystal-line ${line.waveClass} ${line.widthClass}`}
        />
      ))}
    </div>
  )
}

/** @riviere-role ui-design-system-primitive */
export interface CrystallisingSheetProps {
  readonly heading: string
  readonly subLabel: string
  readonly signalLabel: string
  readonly sectionTitles: readonly string[]
  readonly message: string
  readonly busy: boolean
}

/** @riviere-role ui-design-system-primitive */
export function CrystallisingSheet({
  heading,
  subLabel,
  signalLabel,
  sectionTitles,
  message,
  busy,
}: Readonly<CrystallisingSheetProps>): ReactElement {
  return (
    <output
      aria-live="polite"
      aria-busy={busy}
      data-busy={busy ? 'true' : 'false'}
      className="cad-paper-surface cad-wait-crystal-sheet relative block overflow-hidden p-5"
    >
      <div className="cad-prose-measure relative mx-auto">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h3 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
              {heading}
            </h3>
            <p className="m-0 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
              {subLabel}
            </p>
          </div>

          <div className="cad-wait-crystal-capsule flex items-center gap-3 px-3.5 py-2">
            <span aria-hidden="true" className="cad-wait-liquid-lens" />
            <div>
              <div className="font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-blue-ink)] uppercase">
                {signalLabel}
              </div>
              <div className="text-[12px] font-medium text-[var(--cad-ink)]">{message}</div>
            </div>
          </div>
        </div>

        {sectionTitles.length === 0 ? (
          <SkeletonLines />
        ) : (
          <div className="space-y-5">
            {sectionTitles.map((title) => (
              <section key={title}>
                <h4 className="m-0 mb-2 border-b border-[var(--cad-line-soft)] pb-1 font-head text-[13.5px] font-semibold text-[var(--cad-ink)]">
                  {title}
                </h4>
                <SkeletonLines />
              </section>
            ))}
          </div>
        )}
      </div>
    </output>
  )
}
