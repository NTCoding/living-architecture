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
  it('loads all six planning documents for an existing epic', async () => {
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

  it('throws EpicNotFoundError when the requested epic does not exist', async () => {
    const { workspaceLoader } = setupStack()

    await expect(
      new GetEpicWorkspace(workspaceLoader).execute({ epicSlug: 'missing-epic' }),
    ).rejects.toThrow(EpicNotFoundError)
  })
})
