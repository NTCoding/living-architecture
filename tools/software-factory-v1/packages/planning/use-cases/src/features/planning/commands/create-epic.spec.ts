import { describe, expect, it } from 'vitest'
import {
  CreateEpic,
  DuplicateEpicError,
  EpicCodeTakenError,
  EpicRepository,
  InMemoryPlanningStorageClient,
} from '../../../index'

function setupStack() {
  const storage = new InMemoryPlanningStorageClient()
  return { epics: new EpicRepository(storage) }
}

describe('CreateEpic', () => {
  it('derives the slug of the epic from its title', async () => {
    const { epics } = setupStack()

    const created = await new CreateEpic(epics).execute({
      title: 'Role Cache Engine',
      summary: 'Speeds up incremental AST checks.',
      nowIso: '2026-11-29T10:00:00.000Z',
    })

    expect(created.epic.slug).toBe('role-cache-engine')
  })

  it('creates the six planning documents of the epic', async () => {
    const { epics } = setupStack()

    const created = await new CreateEpic(epics).execute({
      title: 'Role Cache Engine',
      summary: 'Speeds up incremental AST checks.',
      nowIso: '2026-11-29T10:00:00.000Z',
    })

    expect(created.documents).toHaveLength(6)
  })

  it('uses the slug it is given', async () => {
    const { epics } = setupStack()

    const created = await new CreateEpic(epics).execute({
      title: 'Zero Code',
      summary: 'Custom slug.',
      slug: 'custom-slug',
    })

    expect(created.epic.slug).toBe('custom-slug')
  })

  it('uses the epic code it is given', async () => {
    const { epics } = setupStack()

    const created = await new CreateEpic(epics).execute({
      title: 'Zero Code',
      summary: 'Custom code.',
      code: 'EP-88',
    })

    expect(created.epic.code).toBe('EP-88')
  })

  it('throws DuplicateEpicError for a slug that another epic already has', async () => {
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

  it('throws EpicCodeTakenError when the given code belongs to another epic', async () => {
    const { epics } = setupStack()
    await new CreateEpic(epics).execute({ title: 'First', summary: 'First', code: 'EP-88' })

    await expect(
      new CreateEpic(epics).execute({ title: 'Second', summary: 'Second', code: 'EP-88' }),
    ).rejects.toThrow(EpicCodeTakenError)
  })

  it('gives two epics created at the same moment different codes', async () => {
    const { epics } = setupStack()

    const created = await Promise.all([
      new CreateEpic(epics).execute({ title: 'First', summary: 'First' }),
      new CreateEpic(epics).execute({ title: 'Second', summary: 'Second' }),
    ])

    expect(new Set(created.map((result) => result.epic.code)).size).toBe(2)
  })
})
