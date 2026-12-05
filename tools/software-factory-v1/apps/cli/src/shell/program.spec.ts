import type {
  AgentEditNoticeSnapshot,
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
import { formatEpicStatusLines, formatThreadLines } from '../infra/cli/presentation/planning-output'
import { reportFactoryPlanFailure } from '../infra/cli/presentation/factory-plan-errors'
import { runFactoryPlan } from './program'

const EPIC_SLUG = 'software-factory-ux'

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

  it('lists the open comment threads of an epic', async () => {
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

  it('lists every thread across epics when no filter flags are given', async () => {
    const options = await seedEpic()
    const environment = { FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }

    const allCode = await runFactoryPlan(environment, ['threads', 'list'])

    expect(allCode).toBe(0)
    expect(stdoutLines.join('\n')).toContain('thread-1 · prd · open · attached')
  })

  it('filters threads by epic when only --epic is passed', async () => {
    const options = await seedEpic()
    const environment = { FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }

    const epicCode = await runFactoryPlan(environment, ['threads', 'list', '--epic', EPIC_SLUG])

    expect(epicCode).toBe(0)
    expect(stdoutLines.join('\n')).toContain('thread-1 · prd · open · attached')
  })

  it('says so when no thread matches the filter', async () => {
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

  it('appends an agent reply to threads.yml for a comment thread', async () => {
    const options = await seedEpic()

    const exitCode = await runFactoryPlan({ FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }, [
      'threads',
      'reply',
      'thread-1',
      '--epic',
      EPIC_SLUG,
      'Adding it to the delivery plan.',
    ])

    expect(exitCode).toBe(0)
    expect(stdoutLines.at(0)).toContain('Replied to thread-1 in software-factory-ux')
    expect(
      await readFile(join(options.artifactsDirectory, EPIC_SLUG, 'threads.yml'), 'utf8'),
    ).toContain('Adding it to the delivery plan.')
  })

  it('writes a recorded agent edit notice to threads.yml', async () => {
    const options = await seedEpic()

    const exitCode = await runFactoryPlan({ FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }, [
      'edit',
      'record',
      '--epic',
      EPIC_SLUG,
      '--doc',
      'prd',
      '--kind',
      'applied',
      'Added scope.',
    ])

    expect(exitCode).toBe(0)
    expect(stdoutLines.at(0)).toContain('Recorded applied edit')
    expect(
      await readFile(join(options.artifactsDirectory, EPIC_SLUG, 'threads.yml'), 'utf8'),
    ).toContain('Added scope.')
  })

  it('prints each epic with stage alongside open thread/edit counts', async () => {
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

  it('reports an unknown status, document, or edit kind as a usage error', async () => {
    const options = await seedEpic()
    const environment = { FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }

    const statusCode = await runFactoryPlan(environment, ['threads', 'list', '--status', 'closed'])
    const documentCode = await runFactoryPlan(environment, [
      'edit',
      'record',
      '--epic',
      EPIC_SLUG,
      '--doc',
      'notes',
      '--kind',
      'applied',
      'Summary.',
    ])
    const kindCode = await runFactoryPlan(environment, [
      'edit',
      'record',
      '--epic',
      EPIC_SLUG,
      '--doc',
      'prd',
      '--kind',
      'reverted',
      'Summary.',
    ])

    expect([statusCode, documentCode, kindCode]).toStrictEqual([2, 2, 2])
    expect(stderrLines.join('\n')).toContain("Unknown thread status 'closed'")
  })

  it('reports missing options as a usage error', async () => {
    const options = await seedEpic()
    const environment = { FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }

    const replyCode = await runFactoryPlan(environment, ['threads', 'reply', 'thread-1', 'Words'])
    const editCode = await runFactoryPlan(environment, ['edit', 'record', 'Summary.'])

    expect([replyCode, editCode]).toStrictEqual([2, 2])
    expect(stderrLines.join('\n')).toContain('threads reply needs --epic <slug>.')
  })

  it('reports a failure that is not a usage error with exit code 1', async () => {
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

  it('exits 0 when invoked with --help', async () => {
    const options = await seedEpic()
    const environment = { FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }

    const helpCode = await runFactoryPlan(environment, ['--help'])

    expect(helpCode).toBe(0)
  })

  it('exits 1 when invoked with an unknown subcommand', async () => {
    const options = await seedEpic()
    const environment = { FACTORY_ARTIFACTS_DIR: options.artifactsDirectory }

    const unknownCode = await runFactoryPlan(environment, ['missing'])

    expect(unknownCode).toBe(1)
  })

  it('returns empty-threads message from formatThreadLines when given empty array', () => {
    expect(formatThreadLines([])).toBe('No comment threads found.')
  })

  it('returns empty-epics message from formatEpicStatusLines when given empty array', () => {
    expect(formatEpicStatusLines([])).toBe('No epics found.')
  })

  it('formats a non-Error failure value returning exit code 1', () => {
    expect(reportFactoryPlanFailure('plain words')).toBe(1)
  })

  it('describes a thread that has no messages yet', () => {
    const threadWithoutMessages: CommentThreadSnapshot = { ...createThread(), messages: [] }
    const editedNotice: AgentEditNoticeSnapshot = {
      id: 'edit-1',
      epicSlug: EPIC_SLUG,
      docType: 'prd',
      kind: 'proposed',
      summary: 'Tighten the scope.',
      createdAt: '2026-11-20T12:00:00.000Z',
      acknowledged: false,
    }

    expect(formatThreadLines([threadWithoutMessages])).toContain('no messages')
    expect(formatEpicStatusLines([])).toBe('No epics found.')
    expect(editedNotice.kind).toBe('proposed')
  })
})
