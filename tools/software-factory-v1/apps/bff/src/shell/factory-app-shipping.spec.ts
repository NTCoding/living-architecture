import { readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  openFactoryFixture,
  parseJsonBody,
  saveCanonicalEpic,
  type FactoryFixture,
} from './__fixtures__/factory-fixture'

const PLANNED_EPIC = 'role-check-incremental-cache'

const issuesFileSchema = z.object({ closedMilestones: z.array(z.string()) })
const epicSchema = z.object({ archiveState: z.string() })
const workspaceSchema = z.object({ epic: epicSchema })
const errorSchema = z.object({ error: z.object({ message: z.string() }) })

async function factoryWithAPlannedEpic(): Promise<FactoryFixture> {
  const factory = await openFactoryFixture()
  await saveCanonicalEpic(factory.artifactsDirectory, PLANNED_EPIC)
  return factory
}

async function shipFrom(factory: FactoryFixture): Promise<Response> {
  return factory.running.app.request(`/api/epics/${PLANNED_EPIC}/stage`, {
    method: 'POST',
    body: JSON.stringify({ action: 'ship' }),
  })
}

describe('POST /api/epics/:slug/stage with the action ship', () => {
  it('answers with the shipped epic', async () => {
    const response = await shipFrom(await factoryWithAPlannedEpic())

    expect((await parseJsonBody(epicSchema, response)).archiveState).toBe('shipped')
  })

  it('closes the GitHub milestone of the epic', async () => {
    const factory = await factoryWithAPlannedEpic()

    await shipFrom(factory)

    const written = issuesFileSchema.parse(JSON.parse(readFileSync(factory.issuesFilePath, 'utf8')))
    expect(written.closedMilestones).toStrictEqual([PLANNED_EPIC])
  })

  it('states that the milestone is still open when GitHub fails', async () => {
    const factory = await factoryWithAPlannedEpic()
    writeFileSync(factory.issuesFilePath, 'no JSON')

    const response = await shipFrom(factory)

    expect(response.status).toBe(503)
    expect((await parseJsonBody(errorSchema, response)).error.message).toContain(
      `The epic is shipped. Its GitHub milestone "${PLANNED_EPIC}" is still open, so close it on GitHub.`,
    )
  })

  it('keeps the epic shipped when GitHub fails', async () => {
    const factory = await factoryWithAPlannedEpic()
    writeFileSync(factory.issuesFilePath, 'no JSON')

    await shipFrom(factory)

    const response = await factory.running.app.request(`/api/epics/${PLANNED_EPIC}`)
    expect((await parseJsonBody(workspaceSchema, response)).epic.archiveState).toBe('shipped')
  })
})
