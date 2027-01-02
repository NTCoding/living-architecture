import { CircleCheck } from 'lucide-react'
import type { ReactElement } from 'react'
import { Button, GlassPanel } from '../../design-system/primitives'
import type { FactoryMilestoneTicketsData } from '../../runtime/factory-client'

/** @riviere-role ui-component */
export interface EpicCompletionSummaryProps {
  readonly epicSlug: string
  readonly shipped: boolean
  readonly busy: boolean
  readonly onShip: () => void
  /** Undefined until GitHub has answered. */
  readonly milestoneTickets?:
    | Pick<FactoryMilestoneTicketsData, 'availability' | 'milestones'>
    | undefined
  /** Where the person sees the way of the plan to the main branch. */
  readonly planOnGitHub?: ReactElement | undefined
}

interface TicketCounts {
  readonly finished: number
  readonly total: number
}

/** Undefined while nobody knows how many tickets are finished. */
function ticketCountsOf(
  data: EpicCompletionSummaryProps['milestoneTickets'],
): TicketCounts | undefined {
  if (data?.availability.status !== 'available') {
    return undefined
  }
  const total = data.milestones.reduce((sum, { totalCount }) => sum + totalCount, 0)
  const finished = data.milestones.reduce((sum, { mergedCount }) => sum + mergedCount, 0)
  return total === 0 ? undefined : { finished, total }
}

function sentenceOf({ finished, total }: TicketCounts): string {
  return `${String(finished)} of ${String(total)} tickets ${finished === 1 ? 'is' : 'are'} finished.`
}

/** @riviere-role ui-component */
export function EpicCompletionSummary({
  epicSlug,
  shipped,
  busy,
  onShip,
  milestoneTickets,
  planOnGitHub,
}: Readonly<EpicCompletionSummaryProps>): ReactElement {
  const tickets = ticketCountsOf(milestoneTickets)
  const hasOpenTickets = tickets !== undefined && tickets.finished < tickets.total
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
          {planOnGitHub === undefined ? null : (
            <div className="w-full border-t border-[var(--cad-line-soft)] pt-4">{planOnGitHub}</div>
          )}
          {shipped ? null : (
            <div className="flex w-full flex-col gap-2.5 border-t border-[var(--cad-line-soft)] pt-4">
              {tickets === undefined ? null : (
                <p className="text-[13px] leading-[1.5] text-[var(--cad-ink)]">
                  {sentenceOf(tickets)}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <a
                  href={`/in-progress?epic=${encodeURIComponent(epicSlug)}`}
                  className="inline-flex h-[30px] items-center rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-3 text-[12px] font-semibold whitespace-nowrap text-[var(--cad-ink)] no-underline hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue-ink)]"
                >
                  Go to the tickets
                </a>
                {hasOpenTickets ? null : (
                  <Button disabled={busy} onClick={onShip}>
                    Mark this epic as shipped
                  </Button>
                )}
              </div>
            </div>
          )}
        </section>
      </GlassPanel>
    </div>
  )
}
