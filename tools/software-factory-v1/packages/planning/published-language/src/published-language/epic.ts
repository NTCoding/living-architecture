import { z } from 'zod'
import { PLANNING_DOCUMENT_TYPES, type PlanningDocumentType } from './planning-document'
import {
  PLANNING_STAGES,
  PLANNING_WAITING_PARTIES,
  type PlanningStage,
  type PlanningStagePhase,
} from './planning-stage'

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const CODE_PATTERN = /^EP-\d+$/
const CODE_PREFIX = 'EP-'

/** @riviere-role domain-error */
export class InvalidPlanningIdentifierError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidPlanningIdentifierError'
  }
}

/** @riviere-role value-object */
export class EpicSlug {
  declare private readonly brand: 'EpicSlug'

  private constructor(readonly value: string) {}

  static parse(raw: string): EpicSlug {
    const trimmed = raw.trim()
    if (!SLUG_PATTERN.test(trimmed)) {
      throw new InvalidPlanningIdentifierError(
        `Invalid epic slug '${raw}'. Expected lowercase kebab-case matching /^[a-z0-9]+(?:-[a-z0-9]+)*$/.`,
      )
    }
    return new EpicSlug(trimmed)
  }

  static fromTitle(title: string): EpicSlug {
    const normalized = title
      .trim()
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/g, '-')
      .split('-')
      .filter((segment) => segment.length > 0)
      .join('-')
    if (normalized.length === 0) {
      throw new InvalidPlanningIdentifierError(
        `Cannot derive an epic slug from empty title '${title}'.`,
      )
    }
    return new EpicSlug(normalized)
  }

  toString(): string {
    return this.value
  }
}

/** @riviere-role value-object */
export class EpicCode {
  declare private readonly brand: 'EpicCode'

  private constructor(readonly value: string) {}

  static parse(raw: string): EpicCode {
    const normalized = raw.trim().toUpperCase()
    if (!CODE_PATTERN.test(normalized)) {
      throw new InvalidPlanningIdentifierError(
        `Invalid epic code '${raw}'. Expected format EP-<number>.`,
      )
    }
    return new EpicCode(normalized)
  }

  static fromNumber(sequenceNumber: number): EpicCode {
    if (!Number.isInteger(sequenceNumber) || sequenceNumber <= 0) {
      throw new InvalidPlanningIdentifierError(
        `Epic code number must be a positive integer, received ${sequenceNumber}.`,
      )
    }
    return new EpicCode(`${CODE_PREFIX}${sequenceNumber}`)
  }

  static fromFirstFreeAfter(taken: readonly EpicCode[]): EpicCode {
    return EpicCode.fromNumber(Math.max(0, ...taken.map((code) => code.sequenceNumber())) + 1)
  }

  private sequenceNumber(): number {
    return Number.parseInt(this.value.slice(CODE_PREFIX.length), 10)
  }

  toString(): string {
    return this.value
  }
}

/** @riviere-role published-language-enumeration */
export const ARCHIVE_STATES = ['active', 'shipped'] as const

/** @riviere-role published-language-enumeration-type */
export type ArchiveState = (typeof ARCHIVE_STATES)[number]

/** @riviere-role published-language-schema */
export interface EpicSnapshot {
  readonly slug: string
  readonly code: string
  readonly title: string
  readonly summary: string
  readonly stage: PlanningStage
  readonly archiveState: ArchiveState
  readonly githubMilestone?: string | undefined
  readonly githubIssueNumbers: readonly number[]
  readonly updatedAt: string
}

/** @riviere-role published-language-schema */
export interface EpicSummary {
  readonly slug: string
  readonly code: string
  readonly title: string
  readonly summary: string
  readonly stage: PlanningStage
  readonly phase?: PlanningStagePhase | undefined
  readonly archiveState: ArchiveState
  readonly openThreadCount: number
  readonly unreadAgentEditCount: number
  readonly activeDocType: PlanningDocumentType
  readonly githubMilestone?: string | undefined
  readonly githubIssueNumbers: readonly number[]
  readonly updatedAt: string
}

const slugSchema = z.string().regex(SLUG_PATTERN)
const codeSchema = z.string().regex(CODE_PATTERN)

const planningStagePhaseSchema = z.union([
  z.object({
    status: z.literal('preparing'),
    preparation: z.literal('questionnaire'),
    waitingOn: z.enum(PLANNING_WAITING_PARTIES),
  }),
  z.object({
    status: z.literal('preparing'),
    preparation: z.enum(['first-draft', 'github-issues']),
    waitingOn: z.literal('agent'),
  }),
  z.object({ status: z.literal('drafting') }),
])

const epicSnapshotSchema = z.object({
  slug: slugSchema,
  code: codeSchema,
  title: z.string().min(1),
  summary: z.string(),
  stage: z.enum(PLANNING_STAGES),
  archiveState: z.enum(ARCHIVE_STATES),
  githubMilestone: z.string().optional(),
  githubIssueNumbers: z.array(z.number().int().positive()),
  updatedAt: z.string().min(1),
})

const epicSummarySchema = z.object({
  slug: slugSchema,
  code: codeSchema,
  title: z.string().min(1),
  summary: z.string(),
  stage: z.enum(PLANNING_STAGES),
  phase: planningStagePhaseSchema.optional(),
  archiveState: z.enum(ARCHIVE_STATES),
  openThreadCount: z.number().int().nonnegative(),
  unreadAgentEditCount: z.number().int().nonnegative(),
  activeDocType: z.enum(PLANNING_DOCUMENT_TYPES),
  githubMilestone: z.string().optional(),
  githubIssueNumbers: z.array(z.number().int().positive()),
  updatedAt: z.string().min(1),
})

function parseWithSchema<T>(
  schema: z.ZodType<T>,
  value: unknown,
):
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = schema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}

/** @riviere-role published-language-parser */
export function parseEpicSnapshot(
  value: unknown,
):
  | { readonly success: true; readonly data: EpicSnapshot }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(epicSnapshotSchema, value)
}

/** @riviere-role published-language-parser */
export function parseEpicSummary(
  value: unknown,
):
  | { readonly success: true; readonly data: EpicSummary }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(epicSummarySchema, value)
}
