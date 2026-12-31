import { describe, expect, it } from 'vitest'
import { PublishPlan } from './publish-plan'

const plan = {
  issueNumber: 455,
  plan: '### 1. do the thing',
  question: null,
  scopeChanges: [],
  waitsForApproval: false,
}

async function commentFor(overrides: Partial<Parameters<PublishPlan['execute']>[0]>) {
  const bodies: string[] = []
  await new PublishPlan(async ({ body }) => {
    bodies.push(body)
    return { commentId: 7000, createdAt: '2026-10-18T10:00:00Z' }
  }).execute({ ...plan, ...overrides })
  return bodies[0]
}

describe('PublishPlan', () => {
  it('posts the plan on the issue', async () => {
    expect(await commentFor({})).toBe(
      "[dev-workflow-v3] Implementer's plan\n\n### 1. do the thing\n\n---\n\nRun `issue-455`.",
    )
  })

  it('returns when the comment was written', async () => {
    const publishPlan = new PublishPlan(async () => ({
      commentId: 7000,
      createdAt: '2026-10-18T10:00:00Z',
    }))

    expect(await publishPlan.execute(plan)).toStrictEqual({ createdAt: '2026-10-18T10:00:00Z' })
  })

  it('shows what differs from the issue', async () => {
    expect(await commentFor({ scopeChanges: ['The adapter stays.'] })).toContain(
      '### Differs from the issue\n\n- The adapter stays.',
    )
  })

  it('shows the commands for a decision when the run waits for one', async () => {
    expect(await commentFor({ waitsForApproval: true })).toContain(
      '- `pnpm factory resume 455 --approve` starts the implementation.\n- `pnpm factory resume 455 --changes "<what to change>"` asks for another plan.',
    )
  })

  it('shows the command for an answer when the plan has a question', async () => {
    expect(await commentFor({ waitsForApproval: true, question: 'Bytes or lines?' })).toContain(
      '### Needs your input\n\nBytes or lines?\n\nThe run waits for your answer: `pnpm factory resume 455 --answer "<your answer>"`',
    )
  })
})
