import path from 'node:path'
import type { DeliveryTicketDraft } from '@software-factory/issue-tracking-published-language'
import { ensureJsonIssueTicket } from '@software-factory/issue-tracking-use-cases/node'
import {
  createCanonicalPlanningFixtures,
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  NotifyAgentOfDocumentEdits,
} from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import { describe, expect, it } from 'vitest'
import { firstCanonicalEpic, makeTempDir } from './__fixtures__/planning-complete-epic'
import { runMockAgentOnce } from './mock-agent'
import { scriptedStageWriting } from './scripted-stage-writing'

const NOTIFIED_AT = '2026-12-03T11:00:00.000Z'
const FIVE_SECONDS_LATER = '2026-12-03T11:00:05.000Z'

async function seedEpicWithNotifiedEdits(slug: string) {
  const root = makeTempDir('sf-mock-agent-sync-')
  const artifactsDirectory = path.join(root, 'PRDs')
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  const template = firstCanonicalEpic()
  await storage.saveEpicRecord(
    {
      epic: { ...template, slug },
      documents: createCanonicalPlanningFixtures()
        .documents.filter((document) => document.epicSlug === template.slug)
        .map((document) => ({ ...document, epicSlug: slug })),
      threads: [],
      agentEdits: [],
      questions: [],
      agentRequests: [],
    },
    { kind: 'create-new' },
  )
  await new NotifyAgentOfDocumentEdits(new EpicRepository(storage)).execute({
    epicSlug: slug,
    stage: 'prd',
  })

  return {
    runTheAgentAt: (nowIso: string) =>
      runMockAgentOnce({
        artifactsDirectory,
        createDeliveryTicket: async (draft: DeliveryTicketDraft) =>
          ensureJsonIssueTicket(path.join(root, 'issues.json'), draft),
        nowIso,
        stageWriting: scriptedStageWriting(),
      }),
    agentRequests: async () => {
      const workspace = await new GetEpicWorkspace(new EpicWorkspaceLoader(storage)).execute({
        epicSlug: slug,
      })
      return workspace.agentRequests
    },
  }
}

describe('runMockAgentOnce for an agent-notified request', () => {
  it('returns no move when it starts to review the edits', async () => {
    const epic = await seedEpicWithNotifiedEdits('edits-first-look')

    expect(await epic.runTheAgentAt(NOTIFIED_AT)).toStrictEqual([])
  })

  it('returns a line about the reviewed edits five seconds later', async () => {
    const epic = await seedEpicWithNotifiedEdits('edits-reviewed')
    await epic.runTheAgentAt(NOTIFIED_AT)

    expect(await epic.runTheAgentAt(FIVE_SECONDS_LATER)).toStrictEqual([
      'reviewed edits for prd of edits-reviewed',
    ])
  })

  it('completes the request five seconds later', async () => {
    const epic = await seedEpicWithNotifiedEdits('edits-completed')
    await epic.runTheAgentAt(NOTIFIED_AT)

    await epic.runTheAgentAt(FIVE_SECONDS_LATER)

    expect(await epic.agentRequests()).toStrictEqual([])
  })
})
