import type { PlanOnGitHub } from '@software-factory/issue-tracking-published-language'
import type { ReactElement } from 'react'
import { Button, ButtonLink, ErrorNotice, WorkingIndicator } from '../../design-system/primitives'
import { NextStepRow } from './next-step-row'
import type { PlanOnGitHubState } from './use-plan-on-github'

function sentenceFor(plan: PlanOnGitHub): ReactElement {
  switch (plan.status) {
    case 'missing':
      return <>The agents that implement the tickets can only read the plan on GitHub.</>
    case 'outdated':
      return <>GitHub has an older plan. Put your latest version there too.</>
    case 'on-main':
      return <>The plan is on the main branch, where the agents read it.</>
    case 'in-pull-request':
      return (
        <>
          Merge{' '}
          <a
            href={plan.pullRequest.url}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-[var(--cad-blue-ink)] underline"
          >
            pull request #{String(plan.pullRequest.number)}
          </a>{' '}
          with the plan, so that the agents can read it.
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

function PlanAction({
  plan,
  busy,
  putOnGitHub,
}: Readonly<
  Pick<PlanOnGitHubState, 'busy' | 'putOnGitHub'> & { readonly plan: PlanOnGitHub }
>): ReactElement | null {
  const label = buttonLabelFor(plan)
  if (label !== undefined) {
    return (
      <Button
        variant="primary"
        disabled={busy}
        onClick={() => {
          void putOnGitHub()
        }}
      >
        {busy ? 'Sending…' : label}
      </Button>
    )
  }
  return plan.status === 'in-pull-request' ? (
    <ButtonLink href={plan.pullRequest.url} variant="primary">
      Open the pull request
    </ButtonLink>
  ) : null
}

/** @riviere-role ui-component */
export function PlanOnGitHubOption({
  plan,
  problem,
  busy,
  putOnGitHub,
}: Readonly<PlanOnGitHubState>): ReactElement {
  return (
    <>
      {plan === undefined && problem === undefined ? (
        <NextStepRow
          title="Put the plan on GitHub"
          text={<WorkingIndicator label="Checking whether the plan is on GitHub" />}
        />
      ) : null}
      {plan === undefined ? null : (
        <NextStepRow
          title={plan.status === 'on-main' ? 'The plan is on GitHub' : 'Put the plan on GitHub'}
          text={sentenceFor(plan)}
          action={<PlanAction plan={plan} busy={busy} putOnGitHub={putOnGitHub} />}
        />
      )}
      {problem === undefined ? null : (
        <li className="border-t border-[var(--cad-line)] px-6 py-5">
          <ErrorNotice
            severity="warning"
            title="The factory can’t reach the plan on GitHub"
            message={problem}
          />
        </li>
      )}
    </>
  )
}
