import { z } from 'zod'
import { PersonRequest, RunHistory } from '@living-architecture/dev-workflow-v3-domain-model'

const PLANNED_SCHEMA = z.object({ planMarkdown: z.string().min(1) })

/** The steps that hand on a plan, the last word on the plan first. */
const STEPS_WITH_A_PLAN = ['wait-for-plan-approval', 'draft-plan']

/**
 * The plan for an issue as it stands now, or no text when no run wrote one yet.
 *
 * @riviere-role query-model
 */
export class WrittenPlan {
  private constructor(
    readonly issueNumber: number,
    readonly markdown: string | null,
  ) {}

  static from(
    issueNumber: number,
    saved: readonly {
      readonly runId: string
      readonly steps: readonly { readonly id: string; readonly output: unknown }[]
      readonly suspendPayload: unknown
    }[],
  ): WrittenPlan {
    const newest = RunHistory.fromIds(saved.map((run) => run.runId)).newest(issueNumber)
    const run = saved.find(({ runId }) => runId === newest?.value())
    if (run === undefined) return new WrittenPlan(issueNumber, null)
    const handedOn = STEPS_WITH_A_PLAN.flatMap((id) =>
      run.steps.filter((step) => step.id === id),
    ).flatMap(({ output }) => PLANNED_SCHEMA.safeParse(output).data ?? [])
    return new WrittenPlan(
      issueNumber,
      PersonRequest.parseIfKnown(run.suspendPayload)?.plan() ?? handedOn[0]?.planMarkdown ?? null,
    )
  }
}
