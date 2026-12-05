import { Epic } from '@software-factory/planning-domain-model'
import {
  EpicCode,
  EpicSlug,
  type EpicSnapshot,
  type PlanningDocumentSnapshot,
} from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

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

function nextEpicCode(existingEpics: readonly Epic[]): string {
  const maxNumber = existingEpics.reduce(
    (highest, epic) =>
      Math.max(highest, Number.parseInt(epic.toSnapshot().code.replace('EP-', ''), 10)),
    0,
  )
  return EpicCode.fromNumber(maxNumber + 1).toString()
}

/** @riviere-role command-use-case */
export class CreateEpic {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: CreateEpicInput): Promise<CreateEpicResult> {
    const slug = (
      input.slug === undefined ? EpicSlug.fromTitle(input.title) : EpicSlug.parse(input.slug)
    ).toString()
    const code =
      input.code === undefined
        ? nextEpicCode(await this.epics.load())
        : EpicCode.parse(input.code).toString()
    const nowIso = input.nowIso ?? new Date().toISOString()
    const epic = Epic.createNew({
      slug,
      code,
      title: input.title.trim(),
      summary: input.summary.trim(),
      nowIso,
    })
    epic.requestAgentWork({ job: 'stage-moved', stage: epic.toSnapshot().stage })
    await this.epics.saveNew(epic)
    return {
      epic: epic.toSnapshot(),
      documents: epic.toDocumentSnapshots(),
    }
  }
}
