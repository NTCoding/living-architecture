import {
  DuplicateEpicError,
  Epic,
  PlanningDocument,
  type PlanningStorePort,
} from '@software-factory/planning-domain-model'
import {
  EpicCode,
  EpicSlug,
  PLANNING_DOCUMENT_TYPES,
  type EpicSnapshot,
  type PlanningDocumentSnapshot,
} from '@software-factory/planning-published-language'

/** @riviere-role command-use-case-input */
export interface CreateEpicInput {
  readonly title: string
  readonly summary: string
  readonly slug?: string
  readonly code?: string
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface CreateEpicResult {
  readonly epic: EpicSnapshot
  readonly documents: readonly PlanningDocumentSnapshot[]
}

function nextEpicCode(existingEpics: readonly EpicSnapshot[]): string {
  const maxNumber = existingEpics.reduce((highest, epic) => {
    const parsed = Number.parseInt(epic.code.replace('EP-', ''), 10)
    return Number.isNaN(parsed) ? highest : Math.max(highest, parsed)
  }, 0)
  return EpicCode.fromNumber(maxNumber + 1).toString()
}

/** @riviere-role command-use-case */
export class CreateEpic {
  constructor(private readonly store: PlanningStorePort) {}

  async execute(input: CreateEpicInput): Promise<CreateEpicResult> {
    const slug = (
      input.slug === undefined ? EpicSlug.fromTitle(input.title) : EpicSlug.parse(input.slug)
    ).toString()
    const existing = await this.store.getEpic(slug)
    if (existing !== null) {
      throw new DuplicateEpicError(slug)
    }
    const existingEpics = await this.store.listEpics()
    const code =
      input.code === undefined ? nextEpicCode(existingEpics) : EpicCode.parse(input.code).toString()
    const nowIso = input.nowIso ?? new Date().toISOString()
    const epic = Epic.createNew({
      slug,
      code,
      title: input.title.trim(),
      summary: input.summary.trim(),
      nowIso,
    })
    const epicSnapshot = epic.toSnapshot()
    await this.store.saveEpic(epicSnapshot)
    const documents = await Promise.all(
      PLANNING_DOCUMENT_TYPES.map(async (docType) => {
        const doc = PlanningDocument.fromMarkdown({
          epicSlug: slug,
          docType,
          markdown: `# ${docType.replaceAll('-', ' ').toUpperCase()}: ${epicSnapshot.title}\n\n${epicSnapshot.summary}\n`,
          status: docType === 'problem-definition' ? 'draft' : 'missing',
          updatedAt: nowIso,
        }).toSnapshot()
        await this.store.createDocument(doc)
        return doc
      }),
    )
    return { epic: epicSnapshot, documents }
  }
}
