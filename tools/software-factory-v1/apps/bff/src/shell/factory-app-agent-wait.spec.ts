import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createCanonicalPlanningFixtures } from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import { waitForPendingAgentWork } from '../features/agent/entrypoint/_platform/wait-for-pending-agent-work'
import { createFactoryApp } from './factory-app'

class WaitFailureError extends Error {
  constructor() {
    super('wait failure')
    this.name = 'WaitFailureError'
  }
}

const temporaryDirectories: string[] = []

function openingRound() {
  return [1, 2, 3, 4].map((position) => ({
    id: `q-${String(position)}`,
    round: 1,
    question: `What is the biggest delivery risk, part ${String(position)}?`,
    why: 'Captures mitigation criteria in the PRD.',
  }))
}

async function createSeededArtifacts(): Promise<string> {
  const root = mkdtempSync(path.join(tmpdir(), 'bff-agent-wait-'))
  temporaryDirectories.push(root)
  const artifactsDirectory = path.join(root, 'PRDs')
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  const seed = createCanonicalPlanningFixtures()
  for (const epic of seed.epics) {
    await storage.saveEpicRecord(
      {
        epic,
        documents: seed.documents.filter((document) => document.epicSlug === epic.slug),
        threads: seed.threads.filter((thread) => thread.epicSlug === epic.slug),
        agentEdits: seed.agentEdits.filter((notice) => notice.epicSlug === epic.slug),
        questions: seed.questions.filter((questions) => questions.epicSlug === epic.slug),
        agentRequests: seed.agentRequests[epic.slug] ?? [],
      },
      { kind: 'create-new' },
    )
  }
  return artifactsDirectory
}

async function createSubject(readOnly = false) {
  const artifactsDirectory = await createSeededArtifacts()
  return createFactoryApp({
    artifactsDirectory,
    telemetryDatabasePath: path.join(artifactsDirectory, 'missing.db'),
    webDistDirectory: path.join(artifactsDirectory, 'missing-dist'),
    port: 4848,
    issueTracker: 'fixture',
    agentMode: 'connected',
    agentPresenceFilePath: path.join(artifactsDirectory, 'agent-presence.json'),
    readOnly,
  })
}

async function jsonOf(response: Response): Promise<unknown> {
  return response.json()
}

describe('createFactoryApp agent routes', () => {
  afterEach(() => {
    for (const dir of temporaryDirectories.splice(0)) {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('returns timeout status when no agent work arrives before timeoutMs', async () => {
    const { app } = await createSubject()

    const initialWait = await app.request('http://localhost/api/agent/wait?timeoutMs=30')
    expect(initialWait.status).toBe(200)
    expect(await jsonOf(initialWait)).toStrictEqual({ status: 'timeout', items: [] })
  })

  it('wakes waiting agent poll immediately when document edits are notified', async () => {
    const { app } = await createSubject()

    const waitPromise = app.request('http://localhost/api/agent/wait?epic=software-factory-ux')
    const notifyResponse = await app.request(
      'http://localhost/api/epics/software-factory-ux/notify-agent',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ stage: 'prd' }),
      },
    )
    expect(notifyResponse.status).toBe(200)

    const woken = await waitPromise
    expect(await jsonOf(woken)).toStrictEqual({
      status: 'work-available',
      items: [
        {
          epicSlug: 'software-factory-ux',
          epicTitle: 'Software Factory UX',
          epicStage: 'prd',
          job: 'agent-notified',
          stage: 'prd',
        },
      ],
    })
  })

  it('returns queued agent work immediately without waiting', async () => {
    const { app } = await createSubject()

    await app.request('http://localhost/api/epics/software-factory-ux/notify-agent', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ stage: 'prd' }),
    })

    const immediate = await app.request('http://localhost/api/agent/wait?epic=software-factory-ux')
    expect(await jsonOf(immediate)).toMatchObject({ status: 'work-available' })
  })

  it('empties queued agent work once the agent request completes', async () => {
    const { app } = await createSubject()

    await app.request('http://localhost/api/epics/software-factory-ux/notify-agent', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ stage: 'prd' }),
    })

    const complete = await app.request(
      'http://localhost/api/epics/software-factory-ux/agent-requests/complete',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ job: 'agent-notified', stage: 'prd' }),
      },
    )
    expect(await jsonOf(complete)).toStrictEqual({ agentRequests: [] })

    const afterComplete = await app.request(
      'http://localhost/api/agent/wait?epic=software-factory-ux&timeoutMs=30',
    )
    expect(await jsonOf(afterComplete)).toStrictEqual({ status: 'timeout', items: [] })
  })

  it('publishes stage questions onto an epic without queuing agent work', async () => {
    const { app } = await createSubject()

    const publishResponse = await app.request(
      'http://localhost/api/epics/software-factory-ux/questions/prd',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questions: openingRound() }),
      },
    )
    expect(publishResponse.status).toBe(200)
    expect(await jsonOf(publishResponse)).toMatchObject({
      epicSlug: 'software-factory-ux',
      stage: 'prd',
    })

    const waitAfter = await app.request(
      'http://localhost/api/agent/wait?epic=software-factory-ux&timeoutMs=30',
    )
    expect(await jsonOf(waitAfter)).toStrictEqual({ status: 'timeout', items: [] })
  })

  it('records agent-authored thread replies without queuing agent work', async () => {
    const { app } = await createSubject()

    const agentReply = await app.request(
      'http://localhost/api/epics/software-factory-ux/threads/T-01/replies',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ body: 'Updated based on your comment.', author: 'agent' }),
      },
    )
    expect(agentReply.status).toBe(200)

    const waitAfter = await app.request(
      'http://localhost/api/agent/wait?epic=software-factory-ux&timeoutMs=30',
    )
    expect(await jsonOf(waitAfter)).toStrictEqual({ status: 'timeout', items: [] })
  })

  it('returns 400 naming round plus count when publishing an invalid opening round', async () => {
    const { app } = await createSubject()

    const response = await app.request(
      'http://localhost/api/epics/software-factory-ux/questions/prd',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questions: openingRound().slice(0, 3) }),
      },
    )

    expect(response.status).toBe(400)
    expect(await jsonOf(response)).toStrictEqual({
      error: {
        code: 'invalid-round',
        message: "A stage opens on 4 questions, and round 1 of 'prd' holds 3.",
      },
    })
  })

  it('returns 409 nothing-to-complete when completing the same request twice', async () => {
    const { app } = await createSubject()
    await app.request('http://localhost/api/epics/software-factory-ux/notify-agent', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ stage: 'prd' }),
    })
    const first = await app.request(
      'http://localhost/api/epics/software-factory-ux/agent-requests/complete',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ job: 'agent-notified', stage: 'prd' }),
      },
    )
    expect(first.status).toBe(200)

    const second = await app.request(
      'http://localhost/api/epics/software-factory-ux/agent-requests/complete',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ job: 'agent-notified', stage: 'prd' }),
      },
    )

    expect(second.status).toBe(409)
    expect(await jsonOf(second)).toStrictEqual({
      error: {
        code: 'nothing-to-complete',
        message:
          "Epic 'software-factory-ux' has no 'agent-notified' request waiting for stage 'prd', so the agent completed it already or never asked for it.",
      },
    })
  })

  it('returns 400 when wait timeoutMs query parameter is non-numeric', async () => {
    const readWrite = await createSubject(false)
    const badTimeout = await readWrite.app.request('http://localhost/api/agent/wait?timeoutMs=abc')
    expect(badTimeout.status).toBe(400)
  })

  it('returns 400 when publishing questions for an unknown stage name', async () => {
    const readWrite = await createSubject(false)
    const badStage = await readWrite.app.request(
      'http://localhost/api/epics/software-factory-ux/questions/not-a-stage',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questions: [{ id: 'q', round: 1, question: '?' }] }),
      },
    )
    expect(badStage.status).toBe(400)
  })

  it('returns 400 when publishing malformed stage question objects', async () => {
    const readWrite = await createSubject(false)
    const badQuestion = await readWrite.app.request(
      'http://localhost/api/epics/software-factory-ux/questions/prd',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questions: [{ id: '', round: 0, question: '' }] }),
      },
    )
    expect(badQuestion.status).toBe(400)
  })

  it('returns 409 when completing an agent request in read-only mode', async () => {
    const readOnly = await createSubject(true)
    const readonlyComplete = await readOnly.app.request(
      'http://localhost/api/epics/software-factory-ux/agent-requests/complete',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ job: 'agent-notified', stage: 'prd' }),
      },
    )
    expect(readonlyComplete.status).toBe(409)
  })

  it('returns 404 when completing a request for an unknown epic', async () => {
    const { app } = await createSubject()
    const missingComplete = await app.request(
      'http://localhost/api/epics/missing-epic/agent-requests/complete',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ job: 'agent-notified', stage: 'prd' }),
      },
    )
    expect(missingComplete.status).toBe(404)
  })
})

describe('waitForPendingAgentWork', () => {
  afterEach(() => {
    for (const dir of temporaryDirectories.splice(0)) {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('returns aborted status when the AbortSignal is already aborted', async () => {
    const { watcher } = await createSubject()
    const aborted = new AbortController()
    aborted.abort()

    expect(
      await waitForPendingAgentWork({
        readPendingWork: async () => [],
        watcher,
        timeoutMs: undefined,
        signal: aborted.signal,
      }),
    ).toStrictEqual({ status: 'aborted', items: [] })
  })

  it('rechecks pending work when directory changes arrive mid-poll', async () => {
    const { watcher } = await createSubject()
    const activeController = new AbortController()
    const poll = { calls: 0 }
    const recheckPromise = waitForPendingAgentWork({
      readPendingWork: async () => {
        poll.calls += 1
        if (poll.calls === 2) {
          watcher.notifyDirectoryChanged()
        }
        return poll.calls >= 3 ? ['ready'] : []
      },
      watcher,
      timeoutMs: undefined,
      signal: activeController.signal,
    })
    watcher.notifyDirectoryChanged()

    expect(await recheckPromise).toStrictEqual({ status: 'work-available', items: ['ready'] })
  })

  it('propagates reader errors thrown while rechecking for work', async () => {
    const { watcher } = await createSubject()
    const activeController = new AbortController()
    const failing = { calls: 0 }
    const failingWait = waitForPendingAgentWork({
      readPendingWork: async () => {
        failing.calls += 1
        if (failing.calls >= 2) {
          throw new WaitFailureError()
        }
        return []
      },
      watcher,
      timeoutMs: undefined,
      signal: activeController.signal,
    })

    await expect(failingWait).rejects.toThrow(WaitFailureError)
  })
})
