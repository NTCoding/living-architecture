import type {
  ExecutionRunSummary,
  GithubChecks,
  ReviewerVerdict,
} from '@software-factory/execution-telemetry-published-language'
import type { ReactElement, ReactNode } from 'react'
import { agentOfReviewer, listed } from './ticket-status'

/** @riviere-role ui-component */
export interface ReviewResultsProps {
  readonly run: ExecutionRunSummary
}

function Result({
  passed,
  children,
}: Readonly<{ readonly passed: boolean; readonly children: ReactNode }>): ReactElement {
  return (
    <li>
      <span
        aria-hidden="true"
        className={passed ? 'text-[var(--cad-teal-ink)]' : 'font-bold text-[var(--cad-amber-ink)]'}
      >
        {passed ? '✓' : '!'}
      </span>{' '}
      {children}
    </li>
  )
}

function ReviewersResult({
  verdicts,
}: Readonly<{ readonly verdicts: readonly ReviewerVerdict[] }>): ReactElement | null {
  const withFindings = verdicts.filter(({ status }) => status === 'findings')
  const agents = verdicts.filter(({ reviewer }) => reviewer !== 'coderabbit')
  if (withFindings.length > 0) {
    return (
      <Result passed={false}>
        {`${listed(withFindings.map(({ reviewer }) => agentOfReviewer(reviewer)))} still ${withFindings.length === 1 ? 'has' : 'have'} open findings`}
      </Result>
    )
  }
  return agents.length === 0 ? null : (
    <Result passed>{`All ${String(agents.length)} AI reviewers approved it`}</Result>
  )
}

function ChecksResult({ checks }: Readonly<{ readonly checks: GithubChecks }>): ReactElement {
  switch (checks.status) {
    case 'passed':
      return <Result passed>All checks on GitHub passed</Result>
    case 'waiting':
      return <Result passed={false}>Checks on GitHub are still running</Result>
    case 'failed':
    case 'left-out':
      return (
        <Result passed={false}>
          {checks.failed.length === 0
            ? 'Not all checks on GitHub passed'
            : 'Failed checks on GitHub: '}
          {checks.failed.map(({ name, url }, index) => (
            <span key={name}>
              {index === 0 ? null : ', '}
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="text-[var(--cad-blue-ink)] underline underline-offset-2"
              >
                {name} ↗
              </a>
            </span>
          ))}
        </Result>
      )
  }
}

/**
 * What the reviewers and the checks on GitHub decided about a pull request.
 * @riviere-role ui-component
 */
export function ReviewResults({ run }: Readonly<ReviewResultsProps>): ReactElement {
  return (
    <ul
      aria-label="Results of the review"
      className="mt-2 space-y-1 text-[13px] text-[var(--cad-ink)]"
    >
      <ReviewersResult verdicts={run.verdicts} />
      {run.githubChecks === undefined ? null : <ChecksResult checks={run.githubChecks} />}
    </ul>
  )
}
