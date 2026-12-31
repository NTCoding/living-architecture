import { describe, expect, it, vi } from 'vitest'
import {
  finishedRun,
  followsToTheEnd,
  planRequest,
  stoppedRequest,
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

async function continued(
  input: Partial<ContinueRunInput>,
  runs: readonly SavedRun[] = [savedRun()],
  said: PersonReplyInput | null = null,
) {
  const followRun = followsToTheEnd()
  const askPerson = vi.fn<(wait: RunWait) => Promise<PersonReplyInput | null>>(async () => said)
  const result = await new ContinueRun(async () => runs, askPerson, followRun).execute({
    number: '600',
    reply: null,
    askFirst: false,
    interactive: false,
    ...input,
  })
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

  describe('when the reply does not fit', () => {
    it('does not resume the run', async () => {
      const { followed } = await continued({ reply: { kind: 'answer', answer: 'Yes.' } })

      expect(followed).toBeUndefined()
    })

    it('returns why it does not fit', async () => {
      const { result } = await continued({ reply: { kind: 'answer', answer: 'Yes.' } })

      expect(result.ending).toMatchObject({
        kind: 'waiting',
        refusal: 'The run waits for a decision on the plan.',
      })
    })
  })

  describe('without a reply', () => {
    it('returns what the run waits for', async () => {
      const { result } = await continued({})

      expect(result).toStrictEqual({
        workflow: 'start-implementation',
        runId: 'issue-600',
        number: 600,
        ending: {
          kind: 'waiting',
          waitsFor: 'plan',
          text: '### 1. Do it',
          replies: ['approve', 'change'],
          refusal: null,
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
      ).execute({
        number: '600',
        reply: null,
        askFirst: false,
        interactive: true,
      })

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
      'No run for 600 waits for you. The status of the newest run issue-600 is success.',
    )
  })
})
