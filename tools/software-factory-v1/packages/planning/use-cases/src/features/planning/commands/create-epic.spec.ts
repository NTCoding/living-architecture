import { describe, expect, it } from 'vitest'
import {
  CreateEpic,
  DuplicateEpicError,
  EpicRepository,
  InMemoryPlanningStorageClient,
} from '../../../index'

function setupStack() {
  const storage = new InMemoryPlanningStorageClient()
  return { epics: new EpicRepository(storage) }
}

describe('CreateEpic', () => {
  it('creates a new epic with six draft planning documents', async () => {
    const { epics } = setupStack()

    const created = await new CreateEpic(epics).execute({
      title: 'Role Cache Engine',
      summary: 'Speeds up incremental AST checks.',
      nowIso: '2026-11-29T10:00:00.000Z',
    })

    expect(created.epic.slug).toBe('role-cache-engine')
    expect(created.documents).toHaveLength(6)
  })

  it('uses explicit slug with custom code when provided', async () => {
    const { epics } = setupStack()

    const created = await new CreateEpic(epics).execute({
      title: 'Zero Code',
      summary: 'Custom code and slug.',
      slug: 'custom-slug',
      code: 'EP-88',
    })

    expect(created.epic.slug).toBe('custom-slug')
    expect(created.epic.code).toBe('EP-88')
  })

  it('throws DuplicateEpicError when creating an epic whose slug already exists', async () => {
    const { epics } = setupStack()

    await new CreateEpic(epics).execute({
      title: 'Unique Epic',
      summary: 'First',
      slug: 'unique-epic',
    })

    await expect(
      new CreateEpic(epics).execute({
        title: 'Unique Epic',
        summary: 'Duplicate',
        slug: 'unique-epic',
      }),
    ).rejects.toThrow(DuplicateEpicError)
  })
})
