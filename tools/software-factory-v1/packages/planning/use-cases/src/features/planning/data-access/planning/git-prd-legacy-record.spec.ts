import { describe, expect, it } from 'vitest'
import {
  buildGitPrdLegacyRecord,
  readGitPrdMarkdownHeading,
  readGitPrdMarkdownSummary,
} from './git-prd-legacy-record'

const ARCHIVED_LEGACY_FILE = {
  slug: 'phase-6-eclair-migration',
  code: 'EP-1',
  directoryName: 'archived',
  markdown: '# PRD: Eclair Migration\n\nMoving Eclair onto the shared schema.\n',
  updatedAt: '2026-11-01T09:00:00.000Z',
} as const

const NOT_STARTED_LEGACY_FILE = {
  slug: 'phase-14-cross-repo-linking',
  code: 'EP-2',
  directoryName: 'notstarted',
  markdown: 'Just a note, no heading.\n',
  updatedAt: '2026-11-02T09:00:00.000Z',
} as const

describe('readGitPrdMarkdownHeading', () => {
  it('returns the text of the first top-level heading', () => {
    expect(readGitPrdMarkdownHeading('# PRD: Eclair Migration\n\nBody')).toBe(
      'PRD: Eclair Migration',
    )
  })

  it('returns null for markdown that has no heading', () => {
    expect(readGitPrdMarkdownHeading('No heading here')).toBeNull()
  })

  it('returns null for a heading that has no text', () => {
    expect(readGitPrdMarkdownHeading('# \n\nBody')).toBeNull()
  })
})

describe('readGitPrdMarkdownSummary', () => {
  it('returns the first paragraph after the status label', () => {
    expect(readGitPrdMarkdownSummary('# Heading\n\n**Status:** Approved\n\nBody text.\n')).toBe(
      'Body text.',
    )
  })

  it('returns no text for markdown that has only a rule before a status label', () => {
    expect(readGitPrdMarkdownSummary('# Heading\n\n---\n\n**Status:** Approved\n')).toBe('')
  })
})

describe('buildGitPrdLegacyRecord', () => {
  it('reads an archived legacy file as a shipped epic', () => {
    expect(buildGitPrdLegacyRecord(ARCHIVED_LEGACY_FILE).epic).toStrictEqual({
      slug: 'phase-6-eclair-migration',
      code: 'EP-1',
      title: 'Eclair Migration',
      summary: 'Moving Eclair onto the shared schema.',
      stage: 'planning-complete',
      archiveState: 'shipped',
      githubIssueNumbers: [],
      updatedAt: '2026-11-01T09:00:00.000Z',
    })
  })

  it('reads a legacy file as an epic that has no comment threads', () => {
    expect(buildGitPrdLegacyRecord(ARCHIVED_LEGACY_FILE).threads).toHaveLength(0)
  })

  it('reads a legacy file as an epic that has no agent edits', () => {
    expect(buildGitPrdLegacyRecord(ARCHIVED_LEGACY_FILE).agentEdits).toHaveLength(0)
  })

  it('stores the text of an archived legacy file as one approved PRD', () => {
    const { documents } = buildGitPrdLegacyRecord(ARCHIVED_LEGACY_FILE)

    expect(documents).toHaveLength(1)
    expect(documents.at(0)?.docType).toBe('prd')
    expect(documents.at(0)?.status).toBe('approved')
    expect(documents.at(0)?.markdown).toContain('Moving Eclair onto the shared schema.')
  })

  it('uses the slug as the title when the heading is only the PRD prefix', () => {
    const record = buildGitPrdLegacyRecord({
      slug: 'phase-15-blank-heading',
      code: 'EP-3',
      directoryName: 'active',
      markdown: '# PRD:\n\nSome body.\n',
      updatedAt: '2026-11-03T09:00:00.000Z',
    })

    expect(record.epic.title).toBe('phase-15-blank-heading')
  })

  it('uses the slug as the title when the markdown has no heading', () => {
    expect(buildGitPrdLegacyRecord(NOT_STARTED_LEGACY_FILE).epic.title).toBe(
      'phase-14-cross-repo-linking',
    )
  })

  it('reads a legacy file from the notstarted folder as an active epic at problem-definition', () => {
    const { epic } = buildGitPrdLegacyRecord(NOT_STARTED_LEGACY_FILE)

    expect(epic.stage).toBe('problem-definition')
    expect(epic.archiveState).toBe('active')
  })
})
