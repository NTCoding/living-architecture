import type { PlanOnGitHub } from '@software-factory/issue-tracking-published-language'
import type { ReactElement } from 'react'
import { Button, ErrorNotice } from '../../design-system/primitives'
import { usePlanOnGitHub } from './use-plan-on-github'

const TEXT_CLASSES = 'text-[13px] leading-[1.5] text-[var(--cad-ink)]'

function sentenceFor(plan: PlanOnGitHub): ReactElement {
  switch (plan.status) {
    case 'missing':
      return <>Put the plan on GitHub, so that the agents that build the tickets can read it.</>
    case 'outdated':
      return <>GitHub has an older plan. Put your latest version there too.</>
    case 'on-main':
      return <>The plan is on the main branch, where the agents that build the tickets read it.</>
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
          with the plan, so that the agents that build the tickets can read it.
          {plan.hasNewerChanges ? ' It doesn’t have your latest changes yet.' : null}
        </>
      )
  }
}

function buttonLabelFor(plan: PlanOnGitHub): string | undefined {
  switch (plan.status) {
    case 'missing':
    case 'outdated':
      return 'Open a pull request'
    case 'on-main':
      return undefined
    case 'in-pull-request':
      return plan.hasNewerChanges ? 'Update the pull request' : undefined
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
        <div className="flex flex-wrap items-center gap-3">
          <span className={TEXT_CLASSES}>{sentenceFor(plan)}</span>
          {label === undefined ? null : (
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => {
                void putOnGitHub()
              }}
            >
              {busy ? 'Sending…' : label}
            </Button>
          )}
        </div>
      )}
      {problem === undefined ? null : (
        <ErrorNotice
          severity="warning"
          title="The factory can’t reach the plan on GitHub"
          message={problem}
        />
      )}
    </>
  )
}
