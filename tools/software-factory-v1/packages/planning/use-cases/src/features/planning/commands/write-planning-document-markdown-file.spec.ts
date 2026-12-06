import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { PlanningDocumentSnapshot } from '@software-factory/planning-published-language'
import { EpicRepository } from '../data-access/planning/epic-repository'
import { GitFilesystemPlanningStorageClient } from '../data-access/planning/git-filesystem-planning-storage-client'
import { CreateEpic } from './create-epic'
import { WritePlanningDocument } from './write-planning-document'

const REPOSITORY_ROOT = resolve(process.cwd(), '../../../../..')
const MARKDOWN_CHECK_PATH = resolve(
  REPOSITORY_ROOT,
  'node_modules',
  'markdownlint-cli2',
  'markdownlint-cli2-bin.mjs',
)
const EPIC_TITLE = 'Waiting On Me'
const DOCUMENT_LINES = [
  '# Problem Definition: Waiting On Me',
  '',
  '## Who has the problem',
  '',
  'Maintainers who wait on every stage.',
]
const DOCUMENT = DOCUMENT_LINES.join('\n')
const TERMINATED_DOCUMENT = `${DOCUMENT}\n`

class MissingPlannedDocument extends Error {
  constructor(docType: string) {
    super(`The epic this test created holds no '${docType}' document.`)
    this.name = 'MissingPlannedDocument'
  }
}

class MissingMarkdownCheckSummary extends Error {
  constructor(report: string) {
    super(`The markdown check printed no summary. It printed: ${report}`)
    this.name = 'MissingMarkdownCheckSummary'
  }
}

const temporaryDirectories: string[] = []

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

function plannedDocumentOf(
  documents: readonly PlanningDocumentSnapshot[],
): PlanningDocumentSnapshot {
  const planned = documents.find((document) => document.docType === 'problem-definition')
  if (planned === undefined) {
    throw new MissingPlannedDocument('problem-definition')
  }
  return planned
}

async function writeProblemDefinition(markdown: string): Promise<string> {
  const artifactsDirectory = await mkdtemp(join(tmpdir(), 'sf-planning-document-'))
  temporaryDirectories.push(artifactsDirectory)
  const epics = new EpicRepository(new GitFilesystemPlanningStorageClient({ artifactsDirectory }))
  const created = await new CreateEpic(epics).execute({
    title: EPIC_TITLE,
    summary: 'A maintainer waits on every stage and nothing says what to write next.',
    nowIso: '2026-12-05T09:00:00.000Z',
  })
  await new WritePlanningDocument(epics).execute({
    epicSlug: created.epic.slug,
    docType: 'problem-definition',
    markdown,
    expectedRevision: plannedDocumentOf(created.documents).revision,
    status: 'draft',
    nowIso: '2026-12-05T09:05:00.000Z',
  })
  return join(artifactsDirectory, created.epic.slug, 'problem-definition.md')
}

function markdownCheckSummaryOf(filePath: string): string {
  const report = execFileSync(process.execPath, [MARKDOWN_CHECK_PATH, filePath], {
    cwd: REPOSITORY_ROOT,
    encoding: 'utf8',
  })
  const summary = report.split('\n').find((line) => line.startsWith('Summary:'))
  if (summary === undefined) {
    throw new MissingMarkdownCheckSummary(report)
  }
  return summary
}

describe('the planning document a stage writes', () => {
  it('ends with one newline when the stage wrote none', async () => {
    const filePath = await writeProblemDefinition(DOCUMENT)

    expect(await readFile(filePath, 'utf8')).toBe(TERMINATED_DOCUMENT)
  })

  it('keeps the one newline the stage ended the document with', async () => {
    const filePath = await writeProblemDefinition(TERMINATED_DOCUMENT)

    expect(await readFile(filePath, 'utf8')).toBe(TERMINATED_DOCUMENT)
  })

  it('ends with one newline when the stage ended the document with several', async () => {
    const filePath = await writeProblemDefinition(`${TERMINATED_DOCUMENT}\n\n`)

    expect(await readFile(filePath, 'utf8')).toBe(TERMINATED_DOCUMENT)
  })

  it('ends with one LF newline when the stage wrote CRLF throughout', async () => {
    const filePath = await writeProblemDefinition(DOCUMENT_LINES.join('\r\n'))

    expect(await readFile(filePath, 'utf8')).toBe(TERMINATED_DOCUMENT)
  })

  it('passes the repository markdown check', async () => {
    const filePath = await writeProblemDefinition(DOCUMENT)

    expect(markdownCheckSummaryOf(filePath)).toBe('Summary: 0 error(s)')
  })
})
