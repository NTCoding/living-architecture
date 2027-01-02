import { TriangleAlert } from 'lucide-react'
import type { ReactElement } from 'react'
import type { TimelineStop, TimelineStopState } from './timeline-stops'

/** @riviere-role ui-component */
export interface TicketTimelineProps {
  readonly stops: readonly TimelineStop[]
}

const DOT_CLASSES: Readonly<Record<Exclude<TimelineStopState, 'stopped'>, string>> = {
  done: 'bg-[var(--cad-teal)]',
  feedback: 'bg-[var(--cad-amber)]',
  active: 'bg-[var(--cad-blue)] outline-[1.5px] outline-offset-2 outline-[var(--cad-blue)]',
  pending: 'border-[1.5px] border-[var(--cad-ink-3)] bg-white',
}

const LABEL_CLASSES: Readonly<Record<TimelineStopState, string>> = {
  done: 'font-semibold text-[var(--cad-teal-ink)]',
  feedback: 'font-semibold text-[var(--cad-amber-ink)]',
  active: 'font-semibold text-[var(--cad-blue-ink)]',
  stopped: 'font-semibold text-[var(--cad-crimson-ink)]',
  pending: 'text-[var(--cad-ink-2)]',
}

const NOTE_CLASSES: Readonly<Record<TimelineStopState, string>> = {
  done: 'text-[var(--cad-ink-2)]',
  feedback: 'text-[var(--cad-amber-ink)]',
  active: 'text-[var(--cad-ink-2)]',
  stopped: 'font-semibold text-[var(--cad-crimson-ink)]',
  pending: 'text-[var(--cad-ink-2)]',
}

function StopMark({ state }: Readonly<{ readonly state: TimelineStopState }>): ReactElement {
  if (state === 'stopped') {
    return (
      <span
        aria-hidden="true"
        className="relative z-10 mx-auto -mt-[7px] mb-[1.5px] grid h-[26px] w-[26px] place-items-center rounded-full bg-[var(--cad-crimson-ink)] text-white"
      >
        <TriangleAlert size={15} />
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className={`relative z-10 mx-auto mt-px mb-2.5 block h-[10px] w-[10px] rounded-full ${DOT_CLASSES[state]}`}
    />
  )
}

function LineToStop({ state }: Readonly<{ readonly state: TimelineStopState }>): ReactElement {
  const lineClasses =
    state === 'pending'
      ? 'border-t-[1.5px] border-dashed border-[var(--cad-line)]'
      : 'border-t-2 border-[var(--cad-blue)]'
  return (
    <span aria-hidden="true" className={`absolute top-[5px] right-1/2 w-full ${lineClasses}`} />
  )
}

/** @riviere-role ui-component */
export function TicketTimeline({ stops }: Readonly<TicketTimelineProps>): ReactElement {
  return (
    <ol aria-label="Timeline of the ticket" className="flex list-none overflow-x-auto p-0 pt-3">
      {stops.map((stop, index) => (
        <li
          key={`${stop.label}-${String(index)}`}
          data-state={stop.state}
          aria-current={stop.state === 'active' ? 'step' : undefined}
          className="relative min-w-[84px] flex-1 basis-0 text-center font-mono text-[10.5px] leading-4"
        >
          {index === 0 ? null : <LineToStop state={stop.state} />}
          <StopMark state={stop.state} />
          <span className={`block ${LABEL_CLASSES[stop.state]}`}>{stop.label}</span>
          {stop.time === undefined ? null : (
            <span className="block text-[var(--cad-ink-2)]">{stop.time}</span>
          )}
          {stop.does === undefined ? null : (
            <span className="mt-0.5 block px-2 font-sans text-[12px] leading-[17px] text-[var(--cad-ink)]">
              {stop.does}
            </span>
          )}
          {stop.note === undefined ? null : (
            <span className={`block ${NOTE_CLASSES[stop.state]}`}>{stop.note}</span>
          )}
        </li>
      ))}
    </ol>
  )
}
