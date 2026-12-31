import type {
  CommentThreadSnapshot,
  PlanningDocumentSnapshot,
} from '@software-factory/planning-published-language'
import {
  GitFilesystemPlanningStorageClient,
  type GitPrdStorageOptions,
} from '@software-factory/planning-use-cases/node'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runFactoryPlan } from './program'

const EPIC_SLUG = 'software-factory-ux'

const REPLY_TO_THREAD_1 = [
  'threads',
  'reply',
  'thread-1',
  '--epic',
  EPIC_SLUG,
  'Adding it to the delivery plan.',
] as const

const RECORD_AN_APPLIED_EDIT = [
  'edit',
  'record',
  '--epic',
  EPIC_SLUG,
  '--doc',
  'prd',
  '--kind',
  'applied',
  'Added scope.',
] as const

const temporaryDirectories: string[] = []

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  )
  vi.restoreAllMocks()
})

function createDocument(): PlanningDocumentSnapshot {
  return {
    epicSlug: EPIC_SLUG,
    docType: 'prd',
    title: 'Product Requirements Document',
    markdown: '# Product Requirements Document\n\nScope.\n',
    revision: 'a'.repeat(64),
    status: 'draft',
    updatedAt: '2026-11-20T10:00:00.000Z',
  }
}

function createThread(): CommentThreadSnapshot {
  return {
    id: 'thread-1',
    epicSlug: EPIC_SLUG,
    docType: 'prd',
    anchor: { quote: 'Scope', prefix: '', suffix: '', headingPath: '§ Scope' },
    anchorState: 'attached',
    status: 'open',
    messages: [
      {
        id: 'message-1',
        author: 'human',
        body: 'Please add the sandbox plan.',
        createdAt: '2026-11-20T11:00:00.000Z',
      },
    ],
    createdAt: '2026-11-20T11:00:00.000Z',
    updatedAt: '2026-11-20T11:00:00.000Z',
  }
}

async function seedEpic(): Promise<GitPrdStorageOptions> {
  const artifactsDirectory = await mkdtemp(join(tmpdir(), 'sf-factory-plan-'))
  temporaryDirectories.push(artifactsDirectory)
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  await storage.saveEpicRecord(
    {
      epic: {
        slug: EPIC_SLUG,
        code: 'EP-15',
        title: 'Software Factory UX',
        summary: 'One workspace for planning and delivery.',
        stage: 'prd',
        archiveState: 'active',
        githubIssueNumbers: [501],
        updatedAt: '2026-11-20T10:00:00.000Z',
      },
      documents: [createDocument()],
      threads: [createThread()],
      agentEdits: [],
      questions: [],
      agentRequests: [],
    },
    { kind: 'create-new' },
  )
  return { artifactsDirectory }
}

describe('runFactoryPlan', () => {
  const stdoutLines: string[] = []
  const stderrLines: string[] = []

  beforeEach(() => {
    stdoutLines.length = 0
    stderrLines.length = 0
    vi.spyOn(console, 'log').mockImplementation((line: string) => {
      stdoutLines.push(line)
    })
    vi.spyOn(console, 'error').mockImplementation((line: string) => {
      stderrLines.push(line)
    })
  })

  it('lists the open threads of an epic with their last message', async () => {
    const options = await seedEpic()

    const exitCode = await runFactoryPlan({ FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }, [
      'threads',
      'list',
      '--epic',
      EPIC_SLUG,
      '--status',
      'open',
    ])

    expect(exitCode).toBe(0)
    expect(stdoutLines.at(0)).toContain('thread-1 · prd · open · attached')
    expect(stdoutLines.at(0)).toContain('Please add the sandbox plan.')
  })

  it('lists the threads of every epic when no flag is given', async () => {
    const options = await seedEpic()
    const environment = { FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }

    const allCode = await runFactoryPlan(environment, ['threads', 'list'])

    expect(allCode).toBe(0)
    expect(stdoutLines.join('\n')).toContain('thread-1 · prd · open · attached')
  })

  it('lists the threads of the epic that --epic names', async () => {
    const options = await seedEpic()
    const environment = { FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }

    const epicCode = await runFactoryPlan(environment, ['threads', 'list', '--epic', EPIC_SLUG])

    expect(epicCode).toBe(0)
    expect(stdoutLines.join('\n')).toContain('thread-1 · prd · open · attached')
  })

  it('prints “No comment threads found.” when no thread matches the filter', async () => {
    const options = await seedEpic()

    const exitCode = await runFactoryPlan({ FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }, [
      'threads',
      'list',
      '--status',
      'resolved',
    ])

    expect(exitCode).toBe(0)
    expect(stdoutLines).toStrictEqual(['No comment threads found.'])
  })

  it('writes a reply to threads.yml', async () => {
    const options = await seedEpic()

    await runFactoryPlan({ FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }, REPLY_TO_THREAD_1)

    expect(
      await readFile(join(options.artifactsDirectory, EPIC_SLUG, 'threads.yml'), 'utf8'),
    ).toContain('Adding it to the delivery plan.')
  })

  it('prints the thread it replied to', async () => {
    const options = await seedEpic()

    const exitCode = await runFactoryPlan(
      { FACTORY_ARTIFACTS_DIR: options.artifactsDirectory },
      REPLY_TO_THREAD_1,
    )

    expect(exitCode).toBe(0)
    expect(stdoutLines.at(0)).toContain('Replied to thread-1 in software-factory-ux')
  })

  it('writes a recorded agent edit to threads.yml', async () => {
    const options = await seedEpic()

    await runFactoryPlan(
      { FACTORY_ARTIFACTS_DIR: options.artifactsDirectory },
      RECORD_AN_APPLIED_EDIT,
    )

    expect(
      await readFile(join(options.artifactsDirectory, EPIC_SLUG, 'threads.yml'), 'utf8'),
    ).toContain('Added scope.')
  })

  it('prints the kind of the agent edit it recorded', async () => {
    const options = await seedEpic()

    const exitCode = await runFactoryPlan(
      { FACTORY_ARTIFACTS_DIR: options.artifactsDirectory },
      RECORD_AN_APPLIED_EDIT,
    )

    expect(exitCode).toBe(0)
    expect(stdoutLines.at(0)).toContain('Recorded applied edit')
  })

  it('prints one line per epic with its stage, its open threads, its unread edits', async () => {
    const options = await seedEpic()

    const exitCode = await runFactoryPlan({ FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }, [
      'epics',
      'status',
    ])

    expect(exitCode).toBe(0)
    expect(stdoutLines.at(0)).toBe(
      'software-factory-ux · EP-15 · prd · active · 1 open threads · 0 unread edits',
    )
  })

  it.each([
    {
      mistake: 'an unknown thread status',
      argv: ['threads', 'list', '--status', 'closed'],
      message: "Unknown thread status 'closed'",
    },
    {
      mistake: 'an unknown document',
      argv: ['edit', 'record', '--epic', EPIC_SLUG, '--doc', 'notes', '--kind', 'applied', 'Words'],
      message: 'Unknown document or edit kind.',
    },
    {
      mistake: 'an unknown edit kind',
      argv: ['edit', 'record', '--epic', EPIC_SLUG, '--doc', 'prd', '--kind', 'reverted', 'Words'],
      message: 'Unknown document or edit kind.',
    },
    {
      mistake: 'a reply without --epic',
      argv: ['threads', 'reply', 'thread-1', 'Words'],
      message: 'threads reply needs --epic <slug>.',
    },
    {
      mistake: 'an edit without --epic',
      argv: ['edit', 'record', 'Summary.'],
      message: 'edit record needs --epic, --doc and --kind.',
    },
  ])('exits 2 on $mistake with the message $message', async ({ argv, message }) => {
    const options = await seedEpic()

    const exitCode = await runFactoryPlan(
      { FACTORY_ARTIFACTS_DIR: options.artifactsDirectory },
      argv,
    )

    expect(exitCode).toBe(2)
    expect(stderrLines.join('\n')).toContain(message)
  })

  it('exits 1 on a failure that is not a usage error', async () => {
    const options = await seedEpic()

    const exitCode = await runFactoryPlan({ FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }, [
      'threads',
      'reply',
      'missing-thread',
      '--epic',
      EPIC_SLUG,
      'Words',
    ])

    expect(exitCode).toBe(1)
    expect(stderrLines.at(0)).toContain('factory-plan:')
  })

  it('exits 0 on --help', async () => {
    const options = await seedEpic()
    const environment = { FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }

    const helpCode = await runFactoryPlan(environment, ['--help'])

    expect(helpCode).toBe(0)
  })

  it('exits 1 on an unknown subcommand', async () => {
    const options = await seedEpic()
    const environment = { FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }

    const unknownCode = await runFactoryPlan(environment, ['missing'])

    expect(unknownCode).toBe(1)
  })
})
