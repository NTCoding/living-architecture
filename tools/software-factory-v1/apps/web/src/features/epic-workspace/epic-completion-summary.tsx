import { CircleCheck } from 'lucide-react'
import type { ReactElement } from 'react'
import { Button, GlassPanel } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface EpicCompletionSummaryProps {
  readonly epicSlug: string
  readonly shipped: boolean
  readonly busy: boolean
  readonly onShip: () => void
  /** Where the person sees the way of the plan to the main branch. */
  readonly planOnGitHub?: ReactElement | undefined
}

/** @riviere-role ui-component */
export function EpicCompletionSummary({
  epicSlug,
  shipped,
  busy,
  onShip,
  planOnGitHub,
}: Readonly<EpicCompletionSummaryProps>): ReactElement {
  return (
    // The card takes the prose measure, the width a document's own text column keeps on every step
    // before this one, and adds no padding or vertical centring, so the confirmation starts on the
    // top edge the document card starts on.
    <div className="cad-prose-measure">
      <GlassPanel elevated padding="none">
        <section
          aria-label="Planning completion summary"
          className="flex flex-col items-start gap-4 px-9 py-9"
        >
          <CircleCheck
            aria-hidden="true"
            size={64}
            className="text-[var(--cad-teal-ink)]"
            strokeWidth={1.5}
          />
          <h2 className="m-0 font-head text-[28px] font-bold tracking-tight text-[var(--cad-ink)]">
            Planning is complete
          </h2>
          <p className="m-0 text-[13px] leading-[1.5] text-[var(--cad-ink)]">
            Nothing else is needed from you.
          </p>
          <div className="mt-2 flex w-full flex-col gap-1.5 border-t border-[var(--cad-line-soft)] pt-4">
            <span className="font-mono text-[10.5px] font-semibold tracking-tight text-[var(--cad-ink-2)]">
              WHAT YOU CAN DO NEXT
            </span>
            {shipped ? null : (
              <a
                href={`/in-progress?epic=${epicSlug}`}
                className="text-[13px] leading-[1.5] text-[var(--cad-blue-ink)] underline"
              >
                Build the tickets.
              </a>
            )}
            {planOnGitHub}
            <span className="text-[13px] leading-[1.5] text-[var(--cad-ink)]">
              Edit any document from the side rail.
            </span>
            <a
              href="?stage=task-creation"
              className="text-[13px] leading-[1.5] text-[var(--cad-blue-ink)] underline"
            >
              Look at the milestone tickets.
            </a>
            {shipped ? null : (
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className="text-[13px] leading-[1.5] text-[var(--cad-ink)]">
                  Mark the epic as shipped once its tickets are done.
                </span>
                <Button type="button" size="sm" disabled={busy} onClick={onShip}>
                  Mark as shipped
                </Button>
              </div>
            )}
          </div>
        </section>
      </GlassPanel>
    </div>
  )
}
