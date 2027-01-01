import { describe, expect, it } from 'vitest'
import {
  AnotherCommandWorks,
  aroundARun,
  disturbed,
  finishedRun,
  finishedState,
  followedRun,
  planRequest,
  questionRequest,
} from './__fixtures__/run-test-fixtures'
import { FollowRun } from './follow-run'

const planWait = {
  kind: 'waiting',
  waitsFor: 'plan',
  text: planRequest.text,
  replies: ['approve', 'answer'],
  seen: false,
}

async function waitsForThePlan() {
  return { kind: 'suspended' as const, payload: planRequest }
}

/** Everything around a followed run and the order in which the run was announced and worked. */
function recorded() {
  const events: string[] = []
  const around = aroundARun({
    announce: (runId, begin) => {
      events.push(`${runId} ${begin}`)
    },
    start: async () => {
      events.push('started')
      return { kind: 'finished', result: finishedState }
    },
    resume: async () => {
      events.push('resumed')
      return { kind: 'finished', result: finishedState }
    },
  })
  return { around, events }
}

describe('FollowRun', () => {
  it('starts the run with its input', async () => {
    const around = aroundARun()

    await new FollowRun(around).execute(followedRun())

    expect(around.start).toHaveBeenCalledWith(expect.objectContaining({ runId: 'issue-600' }), {
      issueNumber: 600,
    })
  })

  it('passes on the ids of the review cycles that belong to the run', async () => {
    const around = aroundARun()

    await new FollowRun(around).execute(followedRun())

    expect(around.start).toHaveBeenCalledWith(
      expect.objectContaining({
        reviewCycleRunIds: [1, 2, 3, 4, 5, 6].map((cycle) => `issue-600-review-${String(cycle)}`),
      }),
      expect.anything(),
    )
  })

  it('resumes the run with the reply of the person', async () => {
    const around = aroundARun()

    await new FollowRun(around).execute(
      followedRun({ begin: { kind: 'resume', reply: { kind: 'approve' } } }),
    )

    expect(around.resume).toHaveBeenCalledWith(expect.objectContaining({ runId: 'issue-600' }), {
      kind: 'approve',
    })
  })

  it('announces a new run before it starts', async () => {
    const { around, events } = recorded()

    await new FollowRun(around).execute(followedRun())

    expect(events).toStrictEqual(['issue-600 start', 'started'])
  })

  it('announces a run that continues before it resumes', async () => {
    const { around, events } = recorded()

    await new FollowRun(around).execute(
      followedRun({ begin: { kind: 'resume', reply: { kind: 'approve' } } }),
    )

    expect(events).toStrictEqual(['issue-600 resume', 'resumed'])
  })

  it('restarts a run whose process stopped', async () => {
    const around = aroundARun()

    await new FollowRun(around).execute(followedRun({ begin: { kind: 'restart' } }))

    expect(around.restart).toHaveBeenCalledWith(expect.objectContaining({ runId: 'issue-600' }))
  })

  it.each([
    ['start-implementation', 'issue-600', ['issue-600']],
    ['address-pull-request-feedback', 'pull-request-612', ['issue-455']],
    ['review-pull-request', 'pull-request-612', []],
  ] as const)('works alone on the branch that %s changes', async (workflow, runId, expected) => {
    const branches: string[] = []
    const around = aroundARun({
      workAloneOnBranch: async (subject, work) => {
        branches.push(subject)
        return await work()
      },
    })

    await new FollowRun(around).execute(followedRun({ workflow, runId }))

    expect(branches).toStrictEqual(expected)
  })

  it('starts nothing while another command changes the same branch', async () => {
    const around = aroundARun({ workAloneOnBranch: disturbed })

    await expect(new FollowRun(around).execute(followedRun())).rejects.toThrow(AnotherCommandWorks)
    expect(around.announce).not.toHaveBeenCalled()
  })

  it('observes with the model of the run', async () => {
    const around = aroundARun()

    await new FollowRun(around).execute(followedRun({ observerModel: 'zai/observer' }))

    expect(around.useObserverModel).toHaveBeenCalledWith('zai/observer')
  })

  it('returns what the finished run leaves for the person', async () => {
    const result = await new FollowRun(aroundARun()).execute(followedRun())

    expect(result).toStrictEqual(finishedRun)
  })

  it('returns why the run failed', async () => {
    const around = aroundARun({
      start: async () => ({ kind: 'stopped', reason: 'gh rejected the push' }),
    })

    const { ending } = await new FollowRun(around).execute(followedRun())

    expect(ending).toStrictEqual({ kind: 'failed', reason: 'gh rejected the push' })
  })

  describe('when the run waits for a person', () => {
    it('notifies the person', async () => {
      const around = aroundARun({ start: waitsForThePlan })

      await new FollowRun(around).execute(followedRun())

      expect(around.notifyPerson).toHaveBeenCalledWith('issue-600')
    })

    it('leaves the run waiting when nobody sits at the terminal', async () => {
      const around = aroundARun({ start: waitsForThePlan })

      const { ending } = await new FollowRun(around).execute(followedRun({ interactive: false }))

      expect(ending).toStrictEqual(planWait)
    })

    it('asks nobody when nobody sits at the terminal', async () => {
      const around = aroundARun({ start: waitsForThePlan })

      await new FollowRun(around).execute(followedRun({ interactive: false }))

      expect(around.askPerson).not.toHaveBeenCalled()
    })

    it('shows the person at the terminal what the run waits for', async () => {
      const around = aroundARun({ start: waitsForThePlan })

      await new FollowRun(around).execute(followedRun({ interactive: true }))

      expect(around.askPerson).toHaveBeenCalledWith(planWait)
    })

    it('leaves the run waiting when the person says nothing', async () => {
      const around = aroundARun({ start: waitsForThePlan })

      const { ending } = await new FollowRun(around).execute(followedRun({ interactive: true }))

      expect(ending).toStrictEqual({ ...planWait, seen: true })
    })

    it('leaves the run waiting when nobody can type in the terminal', async () => {
      const around = aroundARun({ start: waitsForThePlan, askPerson: null })

      const { ending } = await new FollowRun(around).execute(followedRun({ interactive: true }))

      expect(ending).toStrictEqual(planWait)
    })

    it('announces that the run continues with the reply', async () => {
      const around = aroundARun({
        start: waitsForThePlan,
        askPerson: async () => ({ kind: 'approve' }),
      })

      await new FollowRun(around).execute(followedRun({ interactive: true }))

      expect(around.announce).toHaveBeenLastCalledWith('issue-600', 'resume')
    })

    it('carries on with every reply until the run ends', async () => {
      const waits = [questionRequest, planRequest]
      const around = aroundARun({
        start: waitsForThePlan,
        askPerson: async ({ waitsFor }) =>
          waitsFor === 'plan'
            ? { kind: 'approve' }
            : { kind: 'answer', answer: 'The new one.', conversation: null },
        resume: async () => {
          const payload = waits.shift()
          return payload === undefined
            ? { kind: 'finished', result: finishedState }
            : { kind: 'suspended', payload }
        },
      })

      const { ending } = await new FollowRun(around).execute(followedRun({ interactive: true }))

      expect(ending.kind).toBe('finished')
    })
  })
})
