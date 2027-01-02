import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { onTestFinished } from 'vitest'
import type { z } from 'zod'
import type {
  EpicSnapshot,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import { createCanonicalPlanningFixtures } from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import { createFactoryApp } from '../factory-app'
import { parseFactoryServerOptions } from '../factory-server-options'

export class FactoryFixtureError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FactoryFixtureError'
  }
}

type FactoryServerOptions = Extract<
  ReturnType<typeof parseFactoryServerOptions>,
  { readonly ok: true }
>['options']

export interface FactoryFixture {
  readonly directory: string
  readonly artifactsDirectory: string
  readonly webDistDirectory: string
  readonly telemetryDatabasePath: string
  readonly agentPresenceFilePath: string
  readonly issuesFilePath: string
  readonly options: FactoryServerOptions
  readonly running: ReturnType<typeof createFactoryApp>
}

export async function createFactoryFixture(
  readOnly = false,
  factoryScript?: string,
): Promise<FactoryFixture> {
  const directory = mkdtempSync(path.join(tmpdir(), 'factory-bff-'))
  const artifactsDirectory = path.join(directory, 'artifacts')
  const webDistDirectory = path.join(directory, 'web')
  const telemetryDatabasePath = path.join(directory, 'missing-mastra.db')
  const agentPresenceFilePath = path.join(directory, 'agent-presence.json')
  const issuesFilePath = path.join(directory, 'issues.json')
  mkdirSync(path.join(directory, '.git'))
  await seedPlanningArtifacts(artifactsDirectory)
  writeIndexPage(webDistDirectory)
  const options = {
    ...readOptions([
      '--artifacts-dir',
      artifactsDirectory,
      '--mastra-db',
      telemetryDatabasePath,
      '--web-dist',
      webDistDirectory,
      '--issue-tracker',
      'fixture',
      '--issues-file',
      issuesFilePath,
      ...(readOnly ? ['--read-only'] : []),
      ...(factoryScript === undefined ? [] : ['--factory-script', factoryScript]),
    ]),
    agentPresenceFilePath,
  }
  return {
    directory,
    artifactsDirectory,
    webDistDirectory,
    telemetryDatabasePath,
    agentPresenceFilePath,
    issuesFilePath,
    options,
    running: createFactoryApp(options),
  }
}

export function removeFactoryFixture(fixture: FactoryFixture): void {
  fixture.running.watcher.stop()
  rmSync(fixture.directory, { recursive: true, force: true })
}

export async function openFactoryFixture(
  readOnly = false,
  factoryScript?: string,
): Promise<FactoryFixture> {
  const fixture = await createFactoryFixture(readOnly, factoryScript)
  onTestFinished(() => {
    removeFactoryFixture(fixture)
  })
  return fixture
}

export function canonicalEpic(slug: string): EpicSnapshot {
  const epic = createCanonicalPlanningFixtures().epics.find((candidate) => candidate.slug === slug)
  if (epic === undefined) {
    throw new FactoryFixtureError(`The canonical fixtures do not hold the epic '${slug}'.`)
  }
  return epic
}

function readOptions(argv: readonly string[]): FactoryServerOptions {
  const parsed = parseFactoryServerOptions(argv)
  if (!parsed.ok) {
    throw new FactoryFixtureError(parsed.message)
  }
  return parsed.options
}

function writeIndexPage(webDistDirectory: string): void {
  mkdirSync(webDistDirectory, { recursive: true })
  writeFileSync(
    path.join(webDistDirectory, 'index.html'),
    '<!doctype html><html><body><div id="root">factory</div></body></html>',
  )
}

async function seedPlanningArtifacts(artifactsDirectory: string): Promise<void> {
  const seed = createCanonicalPlanningFixtures()
  const questions = [
    {
      epicSlug: 'eclair-filters',
      stage: 'problem-definition' as const,
      updatedAt: '2026-11-29T10:00:00.000Z',
      questions: [
        { id: 'q-who', round: 1, question: 'Who has the problem?', answer: 'Maintainers.' },
        { id: 'q-why', round: 1, question: 'Why does it matter?' },
      ],
    },
  ]
  const epics = seed.epics.filter(
    (epic) => epic.slug === 'software-factory-ux' || epic.slug === 'eclair-filters',
  )
  await Promise.all(
    epics.map((epic) =>
      saveCanonicalEpic(
        artifactsDirectory,
        epic.slug,
        questions.filter((stageQuestions) => stageQuestions.epicSlug === epic.slug),
      ),
    ),
  )
}

export async function saveCanonicalEpic(
  artifactsDirectory: string,
  slug: string,
  questions: readonly PlanningStageQuestions[] = [],
): Promise<void> {
  const seed = createCanonicalPlanningFixtures()
  await new GitFilesystemPlanningStorageClient({ artifactsDirectory }).saveEpicRecord(
    {
      epic: canonicalEpic(slug),
      documents: seed.documents.filter((document) => document.epicSlug === slug),
      threads: seed.threads.filter((thread) => thread.epicSlug === slug),
      agentEdits: seed.agentEdits.filter((notice) => notice.epicSlug === slug),
      questions,
      agentRequests: seed.agentRequests[slug] ?? [],
    },
    { kind: 'create-new' },
  )
}

export async function parseJsonBody<T>(schema: z.ZodType<T>, response: Response): Promise<T> {
  const parsed = schema.safeParse(await response.json())
  if (!parsed.success) {
    throw new FactoryFixtureError(
      `The factory answered a body that does not match the expected shape: ${parsed.error.message}`,
    )
  }
  return parsed.data
}
