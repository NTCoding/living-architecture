import { describe, expect, it } from 'vitest'
import {
  CreateEpic,
  EpicListLoader,
  EpicRepository,
  InMemoryPlanningStorageClient,
  ListEpics,
} from '../../../index'

function setupStack() {
  const storage = new InMemoryPlanningStorageClient()
  return {
    epics: new EpicRepository(storage),
    listLoader: new EpicListLoader(storage),
  }
}

describe('ListEpics', () => {
  it('filters listed epics by archiveState', async () => {
    const { epics, listLoader } = setupStack()
    const created = await new CreateEpic(epics).execute({
      title: 'Role Cache Engine',
      summary: 'Speeds up incremental AST checks.',
      nowIso: '2026-11-29T10:00:00.000Z',
    })

    const activeEpics = await new ListEpics(listLoader).execute({ archiveState: 'active' })

    expect(activeEpics.epics.some((item) => item.slug === created.epic.slug)).toBe(true)
  })

  it('returns every epic regardless of archiveState when no filter is supplied', async () => {
    const { epics, listLoader } = setupStack()
    await new CreateEpic(epics).execute({
      title: 'Zero Code',
      summary: 'Custom code.',
      slug: 'custom-slug',
      code: 'EP-88',
    })

    const allEpics = await new ListEpics(listLoader).execute({})

    expect(allEpics.epics.some((epic) => epic.code === 'EP-88')).toBe(true)
  })
})
