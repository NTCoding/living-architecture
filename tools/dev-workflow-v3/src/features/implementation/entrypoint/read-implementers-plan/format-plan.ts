import type { WrittenPlan } from '@living-architecture/dev-workflow-v3-use-cases/queries/written-plan'
import type { TextOutput } from '../../../../infra/cli/presentation/text-output'

/** @riviere-role cli-output-formatter */
export function formatPlan(plan: Pick<WrittenPlan, 'issueNumber' | 'markdown'>): TextOutput {
  return {
    text: plan.markdown ?? `Issue ${String(plan.issueNumber)} doesn't have a plan yet.`,
    exitCode: 0,
  }
}
