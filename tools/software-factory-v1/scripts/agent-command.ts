import { LIVE_ARTIFACTS_DIRECTORY, type FactoryFullPlan } from './factory-full-plan'
import { sandboxPathsIn } from './seed-sandbox'

/** @riviere-role main */
export function trackerArgumentsOf(plan: FactoryFullPlan): readonly string[] {
  switch (plan.issues) {
    case 'json':
      return [
        '--issue-tracker',
        'fixture',
        '--issues-file',
        sandboxPathsIn(plan.sandboxDirectory).issuesFilePath,
      ]
    case 'github':
      return ['--issue-tracker', 'github']
  }
}

/**
 * The command an agent runs beside a factory run. It has the planning directory and the issue tracker
 * of the run, so an agent beside a sandbox doesn't write to the real PRDs or open real GitHub issues.
 * @riviere-role main
 */
export function agentCommandOf(plan: FactoryFullPlan): string {
  const isLive = plan.artifactsDirectory === LIVE_ARTIFACTS_DIRECTORY && plan.issues === 'github'
  const options = ['--artifacts-dir', plan.artifactsDirectory, ...trackerArgumentsOf(plan)]
  return ['pnpm', '--silent', 'agent-connect', ...(isLive ? [] : options)].join(' ')
}
