import { Epic } from '@software-factory/planning-domain-model'
import {
  EpicCode,
  EpicSlug,
  type EpicSnapshot,
  type PlanningDocumentSnapshot,
} from '@software-factory/planning-published-language'
import { EpicCodeTakenError } from '../data-access/planning/epic-code-taken-error'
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

/** @riviere-role command-use-case */
export class CreateEpic {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: CreateEpicInput): Promise<CreateEpicResult> {
    if (input.code !== undefined) {
      return this.createWithCode(input, EpicCode.parse(input.code))
    }
    const taken = (await this.epics.load()).map((epic) => EpicCode.parse(epic.toSnapshot().code))
    try {
      return await this.createWithCode(input, EpicCode.fromFirstFreeAfter(taken))
    } catch (error) {
      if (error instanceof EpicCodeTakenError) {
        return this.execute(input)
      }
      throw error
    }
  }

  private async createWithCode(input: CreateEpicInput, code: EpicCode): Promise<CreateEpicResult> {
    const slug =
      input.slug === undefined ? EpicSlug.fromTitle(input.title) : EpicSlug.parse(input.slug)
    const epic = Epic.createNew({
      slug: slug.toString(),
      code: code.toString(),
      title: input.title.trim(),
      summary: input.summary.trim(),
      nowIso: input.nowIso ?? new Date().toISOString(),
    })
    epic.requestAgentWork({ job: 'stage-moved', stage: epic.toSnapshot().stage })
    await this.epics.saveNew(epic)
    return {
      epic: epic.toSnapshot(),
      documents: epic.toDocumentSnapshots(),
    }
  }
}
