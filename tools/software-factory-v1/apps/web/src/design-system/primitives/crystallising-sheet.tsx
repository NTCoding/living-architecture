import type { ReactElement } from 'react'
import { DocumentSheet } from './document-sheet'

const SKELETON_LINES = [
  { widthClass: 'w-[92%]', waveClass: '' },
  { widthClass: 'w-[74%]', waveClass: 'cad-wait-crystal-delay-1' },
  { widthClass: 'w-[52%]', waveClass: 'cad-wait-crystal-delay-2' },
] as const

function SkeletonLines(): ReactElement {
  return (
    <div className="space-y-3" aria-hidden="true">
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
  /** The title of the document that is being written. */
  readonly heading: string
  /** What the agent does at this moment. */
  readonly message: string
  /** What helps the person to judge how long the wait is. */
  readonly detail?: string | undefined
  readonly sectionTitles: readonly string[]
}

/**
 * The place of a document while the agent works on it.
 * @riviere-role ui-design-system-primitive
 */
export function CrystallisingSheet({
  heading,
  message,
  detail,
  sectionTitles,
}: Readonly<CrystallisingSheetProps>): ReactElement {
  return (
    <output aria-live="polite" aria-busy="true" className="block">
      <DocumentSheet
        title={heading}
        actions={
          <div className="space-y-2">
            <p className="flex items-center gap-3 text-subheading font-medium text-white">
              <span aria-hidden="true" className="cad-wait-liquid-lens" />
              {message}
            </p>
            {detail === undefined ? null : (
              <p className="text-body text-[var(--cad-navy-fg)]">{detail}</p>
            )}
          </div>
        }
      >
        {sectionTitles.length === 0 ? (
          <SkeletonLines />
        ) : (
          <div className="space-y-8">
            {sectionTitles.map((title) => (
              <section key={title}>
                <h3 className="mb-3 font-head text-heading font-bold text-[var(--cad-ink)]">
                  {title}
                </h3>
                <SkeletonLines />
              </section>
            ))}
          </div>
        )}
      </DocumentSheet>
    </output>
  )
}
