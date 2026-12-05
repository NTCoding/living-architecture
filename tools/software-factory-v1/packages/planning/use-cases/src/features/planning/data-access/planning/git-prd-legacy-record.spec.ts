import { describe, expect, it } from 'vitest'
import {
  buildGitPrdLegacyRecord,
  readGitPrdMarkdownHeading,
  readGitPrdMarkdownSummary,
} from './git-prd-legacy-record'

describe('buildGitPrdLegacyRecord', () => {
  it('reads the first top-level heading from markdown', () => {
    expect(readGitPrdMarkdownHeading('# PRD: Eclair Migration\n\nBody')).toBe(
      'PRD: Eclair Migration',
    )
    expect(readGitPrdMarkdownHeading('No heading here')).toBeNull()
    expect(readGitPrdMarkdownHeading('# \n\nBody')).toBeNull()
  })

  it('extracts the first prose paragraph skipping labels or rules', () => {
    expect(readGitPrdMarkdownSummary('# Heading\n\n**Status:** Approved\n\nBody text.\n')).toBe(
      'Body text.',
    )
    expect(readGitPrdMarkdownSummary('# Heading\n\n---\n\n**Status:** Approved\n')).toBe('')
  })

  it('maps heading to epic title extracting summary for archived legacy files', () => {
    const record = buildGitPrdLegacyRecord({
      slug: 'phase-6-eclair-migration',
      code: 'EP-1',
      directoryName: 'archived',
      markdown: '# PRD: Eclair Migration\n\nMoving Eclair onto the shared schema.\n',
      updatedAt: '2026-11-01T09:00:00.000Z',
    })

    expect(record.epic).toStrictEqual({
      slug: 'phase-6-eclair-migration',
      code: 'EP-1',
      title: 'Eclair Migration',
      summary: 'Moving Eclair onto the shared schema.',
      stage: 'planning-complete',
      archiveState: 'shipped',
      githubIssueNumbers: [],
      updatedAt: '2026-11-01T09:00:00.000Z',
    })
    expect(record.documents).toHaveLength(1)
    expect(record.threads).toHaveLength(0)
    expect(record.agentEdits).toHaveLength(0)
  })

  it('stores the legacy file content as one approved PRD document', () => {
    const record = buildGitPrdLegacyRecord({
      slug: 'phase-6-eclair-migration',
      code: 'EP-1',
      directoryName: 'archived',
      markdown: '# PRD: Eclair Migration\n\nMoving Eclair.\n',
      updatedAt: '2026-11-01T09:00:00.000Z',
    })

    expect(record.documents.at(0)?.docType).toBe('prd')
    expect(record.documents.at(0)?.status).toBe('approved')
    expect(record.documents.at(0)?.markdown).toContain('Moving Eclair.')
  })

  it('falls back to slug for title when heading contains only the PRD prefix', () => {
    const record = buildGitPrdLegacyRecord({
      slug: 'phase-15-blank-heading',
      code: 'EP-3',
      directoryName: 'active',
      markdown: '# PRD:\n\nSome body.\n',
      updatedAt: '2026-11-03T09:00:00.000Z',
    })

    expect(record.epic.title).toBe('phase-15-blank-heading')
  })

  it('falls back to slug for title when markdown has no heading', () => {
    const record = buildGitPrdLegacyRecord({
      slug: 'phase-14-cross-repo-linking',
      code: 'EP-2',
      directoryName: 'notstarted',
      markdown: 'Just a note, no heading.\n',
      updatedAt: '2026-11-02T09:00:00.000Z',
    })

    expect(record.epic.title).toBe('phase-14-cross-repo-linking')
  })

  it('maps notstarted legacy directory to problem-definition active state', () => {
    const record = buildGitPrdLegacyRecord({
      slug: 'phase-14-cross-repo-linking',
      code: 'EP-2',
      directoryName: 'notstarted',
      markdown: 'Just a note, no heading.\n',
      updatedAt: '2026-11-02T09:00:00.000Z',
    })

    expect(record.epic.stage).toBe('problem-definition')
    expect(record.epic.archiveState).toBe('active')
  })
})
