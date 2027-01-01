import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface DateTextProps {
  /** An ISO date and time. */
  readonly iso: string
}

const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const DAY_AND_YEAR = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})
const FULL = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short' })

const DAYS_WITHOUT_YEAR = 180
const MILLISECONDS_IN_A_DAY = 86_400_000

function shortDate(date: Date, now: Date): string {
  if (date.toDateString() === now.toDateString()) {
    return `today, ${TIME.format(date)}`
  }
  const age = (now.getTime() - date.getTime()) / MILLISECONDS_IN_A_DAY
  return age < DAYS_WITHOUT_YEAR ? DAY.format(date) : DAY_AND_YEAR.format(date)
}

/**
 * A date as a person says it. The exact time shows when the pointer rests on it.
 * @riviere-role ui-design-system-primitive
 */
export function DateText({ iso }: Readonly<DateTextProps>): ReactElement {
  const date = new Date(iso)
  return (
    <time dateTime={iso} title={FULL.format(date)} className="whitespace-nowrap">
      {shortDate(date, new Date())}
    </time>
  )
}
