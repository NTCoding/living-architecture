import { describe, expect, it } from 'vitest'
import { PublishPlan } from './publish-plan'

const PLAN_URL = 'https://github.test/issues/455#issuecomment-7000'

const plan = {
  issueNumber: 455,
  plan: '### 1. do the thing',
  scopeChanges: [],
  waitsForApproval: false,
}

async function commentFor(overrides: Partial<Parameters<PublishPlan['execute']>[0]>) {
  const bodies: string[] = []
  await new PublishPlan(async ({ body }) => {
    bodies.push(body)
    return { commentId: 7000, createdAt: '2026-10-18T10:00:00Z', url: PLAN_URL }
  }).execute({ ...plan, ...overrides })
  return bodies[0]
}

describe('PublishPlan', () => {
  it('posts the plan on the issue', async () => {
    expect(await commentFor({})).toBe(
      "[dev-workflow-v3] Implementer's plan\n\n### 1. do the thing\n\n---\n\nRun `issue-455`.",
    )
  })

  it('returns where the plan is and when it was written', async () => {
    const publishPlan = new PublishPlan(async () => ({
      commentId: 7000,
      createdAt: '2026-10-18T10:00:00Z',
      url: PLAN_URL,
    }))

    expect(await publishPlan.execute(plan)).toStrictEqual({
      createdAt: '2026-10-18T10:00:00Z',
      url: PLAN_URL,
    })
  })

  it('shows what differs from the issue', async () => {
    expect(await commentFor({ scopeChanges: ['The adapter stays.'] })).toContain(
      '### Differs from the issue\n\n- The adapter stays.',
    )
  })

  it('shows the commands for a decision when the run waits for one', async () => {
    expect(await commentFor({ waitsForApproval: true })).toContain(
      '- `pnpm factory resume 455 --approve` starts the implementation.\n- `pnpm factory resume 455 --answer "<what to change, or a question>"` talks with the planner about it.',
    )
  })
})
