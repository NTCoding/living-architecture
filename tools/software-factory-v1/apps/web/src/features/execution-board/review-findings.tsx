import type {
  FindingStatus,
  ReviewFinding,
} from '@software-factory/execution-telemetry-published-language'
import { Check, TriangleAlert } from 'lucide-react'
import type { ReactElement } from 'react'
import { MarkdownText } from '../../design-system/primitives'
import { CollapsedSection } from './collapsed-section'

/** @riviere-role ui-component */
export interface ReviewFindingsProps {
  readonly findings: readonly ReviewFinding[]
}

const WORDS_BY_STATUS: Readonly<Record<FindingStatus, string>> = {
  open: 'open',
  fixed: 'fixed',
  'partly-fixed': 'partly fixed',
  'not-fixed': 'not fixed',
}

/** The agents decided about every finding that isn't open any more. */
const TITLE_OF_FIX: Readonly<Record<FindingStatus, string>> = {
  open: '',
  fixed: 'How it was fixed',
  'partly-fixed': 'What was fixed',
  'not-fixed': 'Why it wasn’t fixed',
}

const SHORT_TEXT =
  'cad-prose-measure line-clamp-4 break-words [&_.cad-markdown]:text-[13px]! [&_.cad-markdown]:leading-5!'

function countsOf(findings: readonly ReviewFinding[]): string {
  const fixed = findings.filter(({ status }) => status === 'fixed').length
  const left = findings.length - fixed
  return [
    ...(left === 0 ? [] : [`${String(left)} not fixed`]),
    ...(fixed === 0 ? [] : [`${String(fixed)} fixed`]),
  ].join(' · ')
}

function Finding({ finding }: Readonly<{ readonly finding: ReviewFinding }>): ReactElement {
  const { foundIn, reviewer, place, problem, status, fix, url } = finding
  const isFixed = status === 'fixed'
  const Icon = isFixed ? Check : TriangleAlert
  return (
    <li className="grid grid-cols-[15px_1fr] gap-x-2.5 border-t border-[var(--cad-line-soft)] py-3">
      <Icon
        size={15}
        aria-hidden="true"
        className={`mt-0.5 ${isFixed ? 'text-[var(--cad-teal-ink)]' : 'text-[var(--cad-amber-ink)]'}`}
      />
      <div className="min-w-0 space-y-2 text-[13px] leading-5 text-[var(--cad-ink)]">
        <p className="flex flex-wrap items-baseline gap-x-3">
          <span className="font-semibold">{reviewer}</span>
          <span
            className={`font-mono text-[11px] ${isFixed ? 'text-[var(--cad-teal-ink)]' : 'font-semibold text-[var(--cad-amber-ink)]'}`}
          >
            {WORDS_BY_STATUS[status]}
          </span>
          <span className="text-[var(--cad-ink-2)]">{foundIn}</span>
        </p>
        <div className={SHORT_TEXT}>
          <MarkdownText markdown={problem} />
        </div>
        {place === undefined ? null : (
          <p className="font-mono text-[12px] break-all text-[var(--cad-ink-2)]">{place}</p>
        )}
        {fix === undefined ? null : (
          <div>
            <p className="font-semibold">{TITLE_OF_FIX[status]}</p>
            <div className={SHORT_TEXT}>
              <MarkdownText markdown={fix} />
            </div>
          </div>
        )}
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-block text-[var(--cad-blue-ink)] underline underline-offset-2"
        >
          See it on GitHub ↗
        </a>
      </div>
    </li>
  )
}

/**
 * Everything that the reviewers found in the pull request of a ticket, and what the agents did
 * about it.
 * @riviere-role ui-component
 */
export function ReviewFindings({ findings }: Readonly<ReviewFindingsProps>): ReactElement {
  return (
    <CollapsedSection
      title="Review findings"
      status={
        <span className="font-mono text-[11px] text-[var(--cad-ink-2)]">{countsOf(findings)}</span>
      }
    >
      {findings.length === 0 ? (
        <p className="text-[13px] text-[var(--cad-ink-2)]">No findings yet.</p>
      ) : (
        <ul className="list-none p-0">
          {findings.map((finding) => (
            <Finding key={finding.url} finding={finding} />
          ))}
        </ul>
      )}
    </CollapsedSection>
  )
}
