import type { PlanOnGitHub } from '@software-factory/issue-tracking-published-language'
import type { ReactElement } from 'react'
import { Button, ErrorNotice } from '../../design-system/primitives'
import { usePlanOnGitHub } from './use-plan-on-github'

const TEXT_CLASSES = 'text-[13px] leading-[1.5] text-[var(--cad-ink)]'

function sentenceFor(plan: PlanOnGitHub): ReactElement {
  switch (plan.status) {
    case 'missing':
      return (
        <>The agents read the plan of an epic from the main branch. This plan isn’t there yet.</>
      )
    case 'outdated':
      return <>The main branch has an older version of this plan.</>
    case 'on-main':
      return <>The plan is on the main branch, so the agents can read it.</>
    case 'in-pull-request':
      return (
        <>
          Merge{' '}
          <a
            href={plan.pullRequest.url}
            target="_blank"
            rel="noreferrer"
            className="text-[var(--cad-blue-ink)] underline"
          >
            pull request #{String(plan.pullRequest.number)}
          </a>{' '}
          so that the agents can read the plan.
          {plan.hasNewerChanges ? ' Your latest changes aren’t in it yet.' : null}
        </>
      )
  }
}

function buttonLabelFor(plan: PlanOnGitHub): string | undefined {
  switch (plan.status) {
    case 'missing':
      return 'Open a pull request with the plan'
    case 'outdated':
      return 'Open a pull request with the new version'
    case 'on-main':
      return undefined
    case 'in-pull-request':
      return plan.hasNewerChanges ? 'Add my latest changes to the pull request' : undefined
  }
}

/** @riviere-role ui-component */
export function PlanOnGitHubOption({
  epicSlug,
}: Readonly<{ readonly epicSlug: string }>): ReactElement {
  const { plan, problem, busy, putOnGitHub } = usePlanOnGitHub(epicSlug)
  const label = plan === undefined ? undefined : buttonLabelFor(plan)
  return (
    <>
      {plan === undefined ? null : (
        <div className="flex flex-col items-start gap-2.5">
          <p className={TEXT_CLASSES}>{sentenceFor(plan)}</p>
          {label === undefined ? null : (
            <Button
              type="button"
              variant="primary"
              disabled={busy}
              onClick={() => {
                void putOnGitHub()
              }}
            >
              {busy ? 'Working…' : label}
            </Button>
          )}
        </div>
      )}
      {problem === undefined ? null : (
        <ErrorNotice severity="warning" title="Can’t connect to GitHub" message={problem} />
      )}
    </>
  )
}
