import { writeFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { createFactoryApp } from './factory-app'
import {
  createFactoryFixture,
  parseJsonBody,
  removeFactoryFixture,
  type FactoryFixture,
} from './__fixtures__/factory-fixture'

const fixtures: FactoryFixture[] = []

const allEpicsSchema = z.object({
  planning: z.array(z.object({ slug: z.string() })),
  backlog: z.array(z.object({ slug: z.string() })),
  inProgress: z.array(z.object({ slug: z.string() })),
})

const planningBoardSchema = z.object({ grouping: z.string() })

const executionBoardSchema = z.object({ columns: z.array(z.unknown()) })

const shippedArchiveSchema = z.object({ epics: z.array(z.unknown()) })

const inboxSchema = z.object({ items: z.array(z.unknown()) })

async function fixture(readOnly = false): Promise<FactoryFixture> {
  const created = await createFactoryFixture(readOnly)
  fixtures.push(created)
  return created
}

afterEach(() => {
  const last = fixtures.pop()
  if (last === undefined) {
    return
  }
  removeFactoryFixture(last)
})

describe('createFactoryApp board routes', () => {
  it('serves the all epics board', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/boards/all-epics')

    expect(response.status).toBe(200)
    const body = await parseJsonBody(allEpicsSchema, response)
    expect(
      body.planning.map((card) => card.slug).sort((left, right) => left.localeCompare(right)),
    ).toStrictEqual(['eclair-filters', 'software-factory-ux'])
  })

  it('serves the planning board in grouped mode', async () => {
    const { running } = await fixture()

    const grouped = await running.app.request('/api/boards/planning?grouping=5-grouped')

    expect((await parseJsonBody(planningBoardSchema, grouped)).grouping).toBe('5-grouped')
  })

  it('serves the planning board in stage-by-stage mode', async () => {
    const { running } = await fixture()

    const stagewise = await running.app.request('/api/boards/planning?grouping=stage-by-stage')

    expect((await parseJsonBody(planningBoardSchema, stagewise)).grouping).toBe('stage-by-stage')
  })

  it('treats an unknown grouping as the five grouped board', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/boards/planning?grouping=eleven')

    expect((await parseJsonBody(planningBoardSchema, response)).grouping).toBe('5-grouped')
  })

  it('serves the execution board columns', async () => {
    const { running } = await fixture()

    const execution = await running.app.request('/api/boards/execution')

    expect((await parseJsonBody(executionBoardSchema, execution)).columns).toHaveLength(4)
  })

  it('serves the shipped archive entries', async () => {
    const { running } = await fixture()

    const shipped = await running.app.request('/api/boards/shipped')

    expect((await parseJsonBody(shippedArchiveSchema, shipped)).epics).toStrictEqual([])
  })

  it('serves the director inbox', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/inbox')

    expect(response.status).toBe(200)
    expect((await parseJsonBody(inboxSchema, response)).items.length).toBeGreaterThan(0)
  })

  it('serves the runs of the telemetry database', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/runs')

    expect(response.status).toBe(200)
    expect(await response.json()).toStrictEqual([])
  })

  it('answers a run that the telemetry database does not hold with 404', async () => {
    const { running } = await fixture()

    const spans = await running.app.request('/api/runs/issue-999-1/spans')
    const toolCalls = await running.app.request('/api/runs/issue-999-1/tool-calls')
    const transcripts = await running.app.request('/api/runs/issue-999-1/transcripts')

    expect(spans.status).toBe(404)
    expect(toolCalls.status).toBe(404)
    expect(transcripts.status).toBe(404)
  })

  it('answers an empty run id with 400', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/runs/%20/spans')

    expect(response.status).toBe(400)
  })

  it('serves the built web app for a browser route', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/epics/software-factory-ux')

    expect(response.status).toBe(200)
    expect(await response.text()).toContain('factory')
  })

  it('reports sandbox runtime metadata on /api/runtime', async () => {
    const created = await fixture(true)
    const sandboxResponse = await created.running.app.request('/api/runtime')
    expect(sandboxResponse.status).toBe(200)
    expect(await sandboxResponse.json()).toStrictEqual({
      environment: 'sandbox',
      readOnly: true,
      agentMode: 'connected',
      agentLastSeenAt: null,
    })
  })

  it('reports repository runtime metadata on /api/runtime when issueTracker is github', async () => {
    const created = await fixture(true)
    const repoRunning = createFactoryApp({ ...created.options, issueTracker: 'github' })
    try {
      const repoResponse = await repoRunning.app.request('/api/runtime')
      expect(repoResponse.status).toBe(200)
      expect(await repoResponse.json()).toStrictEqual({
        environment: 'repository',
        readOnly: true,
        agentMode: 'connected',
        agentLastSeenAt: null,
      })
    } finally {
      repoRunning.watcher.stop()
    }
  })

  it('reports the agent mode the run was started with on /api/runtime', async () => {
    const created = await fixture()
    const piRun = createFactoryApp({ ...created.options, agentMode: 'pi' })
    try {
      const response = await piRun.app.request('/api/runtime')

      expect(await response.json()).toStrictEqual({
        environment: 'sandbox',
        readOnly: false,
        agentMode: 'pi',
        agentLastSeenAt: null,
      })
    } finally {
      piRun.watcher.stop()
    }
  })

  it('reports agentLastSeenAt timestamp on /api/runtime from agent presence file', async () => {
    const created = await fixture()
    writeFileSync(
      created.agentPresenceFilePath,
      JSON.stringify({ lastSeenAt: '2026-12-05T23:14:07.000Z' }),
    )

    const response = await created.running.app.request('/api/runtime')

    expect(await response.json()).toStrictEqual({
      environment: 'sandbox',
      readOnly: false,
      agentMode: 'connected',
      agentLastSeenAt: '2026-12-05T23:14:07.000Z',
    })
  })
})
