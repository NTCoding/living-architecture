import { describe, expect, it } from 'vitest'
import { parsePlanOnGitHub, type PlanOnGitHub } from '../index'

const IN_PULL_REQUEST: PlanOnGitHub = {
  status: 'in-pull-request',
  pullRequest: { number: 610, url: 'https://github.com/NTCoding/living-architecture/pull/610' },
  hasNewerChanges: false,
}

describe('parsePlanOnGitHub', () => {
  it.each<PlanOnGitHub>([
    { status: 'missing' },
    { status: 'outdated' },
    IN_PULL_REQUEST,
    { status: 'on-main' },
  ])('parses a plan with the status $status', (plan) => {
    expect(parsePlanOnGitHub(plan)).toStrictEqual({ success: true, data: plan })
  })

  it('rejects a pull request without a number', () => {
    const parsed = parsePlanOnGitHub({ ...IN_PULL_REQUEST, pullRequest: { url: 'https://x' } })

    expect(parsed.success ? [] : parsed.issues[0]).toContain('pullRequest.number')
  })
})
