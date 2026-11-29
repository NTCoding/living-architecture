import type { PlanningDocumentType } from '@software-factory/planning-published-language'

const CANONICAL_MARKDOWN_NAMES: Readonly<Record<PlanningDocumentType, string>> = {
  'problem-definition': 'problem-definition.md',
  'solution-exploration': 'solution-exploration.md',
  prd: 'prd.md',
  architecture: 'architecture.md',
  dogfooding: 'dogfooding.md',
  delivery: 'delivery.md',
}

const UPPERCASE_MARKDOWN_NAMES: Readonly<Record<PlanningDocumentType, readonly string[]>> = {
  'problem-definition': [],
  'solution-exploration': [],
  prd: ['PRD.md'],
  architecture: ['ARCH.md'],
  dogfooding: [],
  delivery: [],
}

const LEGACY_DIRECTORY_NAMES = ['active', 'archived', 'notstarted'] as const

function listGitPrdMarkdownFileNames(docType: PlanningDocumentType): readonly string[] {
  return [CANONICAL_MARKDOWN_NAMES[docType], ...UPPERCASE_MARKDOWN_NAMES[docType]]
}

/** @riviere-role external-client-service */
export function resolveGitPrdCanonicalMarkdownFileName(docType: PlanningDocumentType): string {
  return CANONICAL_MARKDOWN_NAMES[docType]
}

/** @riviere-role external-client-service */
export function resolveGitPrdMarkdownFileName(
  docType: PlanningDocumentType,
  availableFileNames: readonly string[],
): string | null {
  const matched = listGitPrdMarkdownFileNames(docType).find((fileName) =>
    availableFileNames.some((available) => available === fileName),
  )
  return matched ?? null
}

/** @riviere-role external-client-service */
export function listGitPrdLegacyDirectoryNames(): readonly string[] {
  return LEGACY_DIRECTORY_NAMES
}

/** @riviere-role external-client-service */
export function isGitPrdLegacyDirectoryName(directoryName: string): boolean {
  return LEGACY_DIRECTORY_NAMES.some((candidate) => candidate === directoryName)
}

/** @riviere-role external-client-service */
export function isGitPrdMarkdownFileName(fileName: string): boolean {
  return fileName.endsWith('.md')
}

function stripMarkdownExtension(fileName: string): string {
  return fileName.endsWith('.md') ? fileName.slice(0, -'.md'.length) : fileName
}

function stripLegacyPrdPrefix(fileName: string): string {
  return fileName.startsWith('PRD-') ? fileName.slice('PRD-'.length) : fileName
}

function trimHyphens(value: string): string {
  const withoutLeading = value.startsWith('-') ? value.slice(1) : value
  return withoutLeading.endsWith('-') ? withoutLeading.slice(0, -1) : withoutLeading
}

/** @riviere-role external-client-service */
export function slugifyGitPrdFileName(fileName: string): string {
  const hyphened = stripLegacyPrdPrefix(stripMarkdownExtension(fileName))
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
  return trimHyphens(hyphened)
}
