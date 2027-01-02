import { describe, expect, it } from 'vitest'
import {
  CreateEpic,
  EpicNotFoundError,
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  InMemoryPlanningStorageClient,
} from '../../../index'

function setupStack() {
  const storage = new InMemoryPlanningStorageClient()
  return {
    epics: new EpicRepository(storage),
    workspaceLoader: new EpicWorkspaceLoader(storage),
  }
}

describe('GetEpicWorkspace', () => {
  it('returns the six planning documents of the epic', async () => {
    const { epics, workspaceLoader } = setupStack()
    const created = await new CreateEpic(epics).execute({
      title: 'Role Cache Engine',
      summary: 'Speeds up incremental AST checks.',
      nowIso: '2026-11-29T10:00:00.000Z',
    })

    const workspace = await new GetEpicWorkspace(workspaceLoader).execute({
      epicSlug: created.epic.slug,
    })

    expect(workspace.documents).toHaveLength(6)
  })

  it('returns the questions the stages of the epic ask', async () => {
    const { workspaceLoader } = setupStack()

    const workspace = await new GetEpicWorkspace(workspaceLoader).execute({
      epicSlug: 'cross-repo-graph-linking',
    })

    expect(workspace.questions).toHaveLength(1)
    expect(workspace.questions[0]?.questions).toHaveLength(4)
  })

  it('says that a stage with unanswered questions waits for you', async () => {
    const { workspaceLoader } = setupStack()

    const workspace = await new GetEpicWorkspace(workspaceLoader).execute({
      epicSlug: 'cross-repo-graph-linking',
    })

    const row = workspace.stageRail.find((candidate) => candidate.stage === 'problem-definition')
    expect(row?.phase).toStrictEqual({
      status: 'preparing',
      preparation: 'questionnaire',
      waitingOn: 'you',
    })
  })

  it('throws EpicNotFoundError for an epic that does not exist', async () => {
    const { workspaceLoader } = setupStack()

    await expect(
      new GetEpicWorkspace(workspaceLoader).execute({ epicSlug: 'missing-epic' }),
    ).rejects.toThrow(EpicNotFoundError)
  })
})
