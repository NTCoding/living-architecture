import {
  DocumentRevision,
  type ArchiveState,
  type PlanningDocumentType,
  type PlanningStage,
} from '@software-factory/planning-published-language'
import type { StoredEpicRecord } from './planning-storage-client'

const LEGACY_PRD_DOCUMENT_TYPE: PlanningDocumentType = 'prd'

/** @riviere-role external-client-service */
export function readGitPrdMarkdownHeading(markdown: string): string | null {
  const headingLine = markdown.split('\n').find((line) => line.startsWith('# '))
  if (headingLine === undefined) {
    return null
  }
  const heading = headingLine.replace(/^#\s+/, '').trim()
  return heading.length > 0 ? heading : null
}

/** @riviere-role external-client-service */
export function readGitPrdMarkdownSummary(markdown: string): string {
  const paragraphLine = markdown.split('\n').find((line) => {
    const trimmed = line.trim()
    const isBodyLine =
      trimmed.length > 0 &&
      !trimmed.startsWith('#') &&
      !trimmed.startsWith('**') &&
      !trimmed.startsWith('---')
    return isBodyLine
  })
  return paragraphLine === undefined ? '' : paragraphLine.trim()
}

function resolveLegacyTitle(markdown: string, slug: string): string {
  const heading = readGitPrdMarkdownHeading(markdown)
  if (heading === null) {
    return slug
  }
  const withoutPrefix = heading.replace(/^PRD\s*[:\-–]\s*/i, '').trim()
  return withoutPrefix.length > 0 ? withoutPrefix : slug
}

function resolveLegacyStage(directoryName: string): PlanningStage {
  return directoryName === 'notstarted' ? 'problem-definition' : 'planning-complete'
}

function resolveLegacyArchiveState(directoryName: string): ArchiveState {
  return directoryName === 'archived' ? 'shipped' : 'active'
}

/** @riviere-role external-client-service */
export function buildGitPrdLegacyRecord(input: {
  readonly slug: string
  readonly code: string
  readonly directoryName: string
  readonly markdown: string
  readonly updatedAt: string
}): StoredEpicRecord {
  const title = resolveLegacyTitle(input.markdown, input.slug)
  return {
    epic: {
      slug: input.slug,
      code: input.code,
      title,
      summary: readGitPrdMarkdownSummary(input.markdown),
      stage: resolveLegacyStage(input.directoryName),
      archiveState: resolveLegacyArchiveState(input.directoryName),
      githubIssueNumbers: [],
      updatedAt: input.updatedAt,
    },
    documents: [
      {
        epicSlug: input.slug,
        docType: LEGACY_PRD_DOCUMENT_TYPE,
        title,
        markdown: input.markdown,
        revision: DocumentRevision.fromContent(input.markdown).toString(),
        status: 'approved',
        updatedAt: input.updatedAt,
      },
    ],
    threads: [],
    agentEdits: [],
    questions: [],
    agentRequests: [],
  }
}
