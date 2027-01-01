import { describe, expect, it } from 'vitest'
import { InMemoryStore } from '@mastra/core/storage'
import {
  factoryIn,
  helpfulModel,
  startInput,
  startedIn,
} from './__fixtures__/build-workflow-test-fixtures'
import { isReviewer, succeeded } from './__fixtures__/build-workflow-expectation-fixtures'

describe('a run that lost its process', () => {
  /** Stops for good while one agent works. Another process restarts the run with the same storage. */
  async function restartedAfterLosing(agentId: string) {
    const storage = new InMemoryStore()
    await new Promise<void>((resolve) => {
      void factoryIn(
        {
          generate: async (request) => {
            if (request.agentId !== agentId) return await helpfulModel(request)
            resolve()
            return await new Promise(() => undefined)
          },
        },
        storage,
      ).then(async (factory) => await startedIn(factory, 'issue-455', startInput))
    })
    const asked: string[] = []
    const factory = await factoryIn(
      {
        generate: async (request) => {
          asked.push(request.agentId)
          return await helpfulModel(request)
        },
      },
      storage,
    )
    const run = await factory.getWorkflow('start-implementation').createRun({ runId: 'issue-455' })
    return { asked, finished: await run.restart() }
  }

  it.each(['implementer', 'bug-scanner'])(
    'finishes after it is restarted in the step of the %s',
    async (agentId) => {
      const { finished } = await restartedAfterLosing(agentId)

      expect(finished).toStrictEqual(succeeded({ readyForHuman: true, approved: true }))
    },
  )

  it('does not repeat the work from before the review', async () => {
    const { asked } = await restartedAfterLosing('bug-scanner')

    expect(asked.filter((agentId) => !isReviewer(agentId))).toStrictEqual([])
  })
})
