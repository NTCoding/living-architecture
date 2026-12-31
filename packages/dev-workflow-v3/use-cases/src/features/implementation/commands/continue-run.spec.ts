import { describe, expect, it, vi } from 'vitest'
import {
  AnotherCommandWorks,
  disturbed,
  finishedRun,
  followsToTheEnd,
  planRequest,
  stoppedRequest,
  undisturbed,
} from './__fixtures__/run-test-fixtures'
import { ContinueRun } from './continue-run'
import type { ContinueRunInput } from './continue-run'
import type { PersonReplyInput, RunWait } from './follow-run'

type SavedRun = Awaited<ReturnType<ConstructorParameters<typeof ContinueRun>[0]>>[number]

function savedRun(overrides: Partial<SavedRun> = {}): SavedRun {
  return {
    workflow: 'start-implementation',
    runId: 'issue-600',
    status: 'suspended',
    input: { model: 'zai/glm-5.3', observerModel: 'zai/glm-5.3-flash' },
    waitsFor: planRequest,
    ...overrides,
  }
}

const request: ContinueRunInput = {
  number: '600',
  reply: null,
  askFirst: false,
  interactive: false,
}

async function continued(
  input: Partial<ContinueRunInput>,
  runs: readonly SavedRun[] = [savedRun()],
  said: PersonReplyInput | null = null,
) {
  const followRun = followsToTheEnd()
  const askPerson = vi.fn<(wait: RunWait) => Promise<PersonReplyInput | null>>(async () => said)
  const result = await new ContinueRun(async () => runs, askPerson, followRun, undisturbed).execute(
    { ...request, ...input },
  )
  return { result, askPerson, followed: followRun.mock.calls[0]?.[0] }
}

describe('ContinueRun', () => {
  it('resumes the run with the reply', async () => {
    const { followed } = await continued({ reply: { kind: 'approve' } })

    expect(followed).toStrictEqual({
      workflow: 'start-implementation',
      runId: 'issue-600',
      observerModel: 'zai/glm-5.3-flash',
      interactive: false,
      begin: { kind: 'resume', reply: { kind: 'approve' } },
    })
  })

  it('returns how the run ended', async () => {
    expect((await continued({ reply: { kind: 'approve' } })).result).toStrictEqual(finishedRun)
  })

  it('observes with the model of the agents when the run has no observer model', async () => {
    const run = savedRun({ input: { model: 'zai/glm-5.3' } })

    const { followed } = await continued({ reply: { kind: 'approve' } }, [run])

    expect(followed?.observerModel).toBe('zai/glm-5.3')
  })

  it('continues the newest run that waits', async () => {
    const { followed } = await continued({ reply: { kind: 'approve' } }, [
      savedRun(),
      savedRun({ runId: 'issue-600-2' }),
      savedRun({ runId: 'issue-600-3', status: 'failed', waitsFor: null }),
    ])

    expect(followed?.runId).toBe('issue-600-2')
  })

  it('does not resume the run with a reply that does not fit', async () => {
    const followRun = followsToTheEnd()

    await expect(
      new ContinueRun(async () => [savedRun()], null, followRun, undisturbed).execute({
        ...request,
        reply: { kind: 'answer', answer: 'Yes.' },
      }),
    ).rejects.toThrow('The run waits for a decision on the plan.')
    expect(followRun).not.toHaveBeenCalled()
  })

  it('continues nothing while another command works on the same number', async () => {
    const followRun = followsToTheEnd()

    await expect(
      new ContinueRun(async () => [savedRun()], null, followRun, disturbed).execute({
        ...request,
        reply: { kind: 'approve' },
      }),
    ).rejects.toThrow(AnotherCommandWorks)
    expect(followRun).not.toHaveBeenCalled()
  })

  describe('without a reply', () => {
    it('explains which decision is missing when nobody can type', async () => {
      await expect(continued({})).rejects.toThrow('The run waits for a decision on the plan.')
    })

    it('shows what the run waits for when the person wants to see it', async () => {
      const { result } = await continued({ askFirst: true })

      expect(result).toStrictEqual({
        workflow: 'start-implementation',
        runId: 'issue-600',
        number: 600,
        ending: {
          kind: 'waiting',
          waitsFor: 'plan',
          text: '### 1. Do it',
          replies: ['approve', 'change'],
          seen: false,
        },
      })
    })

    it('lets a stopped agent carry on', async () => {
      const { followed } = await continued({}, [savedRun({ waitsFor: stoppedRequest })])

      expect(followed?.begin).toStrictEqual({ kind: 'resume', reply: { kind: 'continue' } })
    })

    it('asks the person first when they want to talk to a stopped agent', async () => {
      const { askPerson } = await continued({ askFirst: true, interactive: true }, [
        savedRun({ waitsFor: stoppedRequest }),
      ])

      expect(askPerson).toHaveBeenCalledWith(expect.objectContaining({ waitsFor: 'stopped' }))
    })

    it('resumes with what the person says at the terminal', async () => {
      const { followed } = await continued({ interactive: true }, [savedRun()], {
        kind: 'approve',
      })

      expect(followed?.begin).toStrictEqual({ kind: 'resume', reply: { kind: 'approve' } })
    })

    it('leaves the run waiting when nobody can type in the terminal', async () => {
      const result = await new ContinueRun(
        async () => [savedRun()],
        null,
        followsToTheEnd(),
        undisturbed,
      ).execute({ ...request, askFirst: true, interactive: true })

      expect(result.ending).toMatchObject({ kind: 'waiting', seen: false })
    })

    it('leaves the run waiting when the person says nothing at the terminal', async () => {
      const { result } = await continued({ interactive: true })

      expect(result.ending).toMatchObject({ kind: 'waiting', seen: true })
    })
  })

  it('explains that the factory never ran for the number', async () => {
    await expect(continued({}, [])).rejects.toThrow('The factory never ran for 600.')
  })

  it('explains what happened to the newest run when no run waits', async () => {
    const run = savedRun({ status: 'success', waitsFor: null })

    await expect(continued({}, [run])).rejects.toThrow(
      'Nothing waits for you on 600 because the status of the newest run issue-600 is success.',
    )
  })
})
