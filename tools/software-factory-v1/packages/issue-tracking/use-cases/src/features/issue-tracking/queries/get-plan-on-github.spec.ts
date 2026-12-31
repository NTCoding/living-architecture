import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { EPIC_SLUG, PlanCheckout } from '../data-access/plan-on-github/__fixtures__/plan-checkout'

const held: { checkout: PlanCheckout | undefined } = { checkout: undefined }

function checkout(): PlanCheckout {
  held.checkout ??= new PlanCheckout()
  return held.checkout
}

async function planOnGitHub(): Promise<unknown> {
  const { planOnGitHub: plan } = await checkout().query().execute({ epicSlug: EPIC_SLUG })
  return plan
}

describe('GetPlanOnGitHub', () => {
  beforeEach(() => {
    checkout().write('prd.md', '# Invoice export\n')
    checkout().write('marker.yml', 'stage: prd\n')
  })

  afterEach(() => {
    checkout().remove()
    held.checkout = undefined
  })

  it('reports a plan that was never on GitHub as missing', async () => {
    expect(await planOnGitHub()).toStrictEqual({ status: 'missing' })
  })

  it('reports the open pull request of a plan', async () => {
    await checkout().storage().store(EPIC_SLUG)

    expect(await planOnGitHub()).toMatchObject({
      status: 'in-pull-request',
      pullRequest: { url: expect.stringContaining('/pull/') },
      hasNewerChanges: false,
    })
  })

  it('reports a document that changed after it went to the pull request', async () => {
    await checkout().storage().store(EPIC_SLUG)
    checkout().write('prd.md', '# Invoice export to CSV\n')

    expect(await planOnGitHub()).toMatchObject({ hasNewerChanges: true })
  })

  it('reports a merged plan as on main', async () => {
    await checkout().storage().store(EPIC_SLUG)
    checkout().mergePullRequest()

    expect(await planOnGitHub()).toStrictEqual({ status: 'on-main' })
  })

  it('keeps a merged plan on main after a comment', async () => {
    await checkout().storage().store(EPIC_SLUG)
    checkout().mergePullRequest()
    checkout().write('threads.yml', 'threads: []\n')

    expect(await planOnGitHub()).toStrictEqual({ status: 'on-main' })
  })

  it('reports a plan that changed after the merge as outdated', async () => {
    await checkout().storage().store(EPIC_SLUG)
    checkout().mergePullRequest()
    checkout().write('prd.md', '# Invoice export to CSV\n')

    expect(await planOnGitHub()).toStrictEqual({ status: 'outdated' })
  })
})
