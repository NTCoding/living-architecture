import type {
  CreateEpic,
  GetEpicWorkspace,
  TransitionEpicStage,
} from '@software-factory/planning-use-cases'
import {
  DocumentChangedSinceReadError,
  InvalidStageTransitionError,
} from '@software-factory/planning-domain-model'
import {
  DuplicateEpicError,
  EpicNotFoundError,
  EpicRevisionConflictError,
} from '@software-factory/planning-use-cases'
import { PLANNING_STAGES, type PlanningStage } from '@software-factory/planning-published-language'
import type { Context } from 'hono'
import { readRequiredParameter, readValidatedBody } from '../../../../infra/http/http-requests'
import {
  conflictResponse,
  epicChangedResponse,
  notFoundResponse,
  readOnlyResponse,
  okResponse,
  unavailableResponse,
  unexpectedErrorResponse,
} from '../../../../infra/http/http-responses'
import { z } from 'zod'

/** @riviere-role command-use-case-input */
export interface EpicsEntrypointInput {
  readonly getEpicWorkspace: GetEpicWorkspace
  readonly createEpic: CreateEpic
  readonly transitionEpicStage: TransitionEpicStage
  readonly closeMilestone: (title: string | undefined) => Promise<{ readonly leftOpen?: string }>
  readonly readOnly: boolean
}

const createEpicBodySchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  slug: z.string().min(1).optional(),
})

const stageBodySchema = z.object({
  action: z.enum(['approve-draft', 'return-to-stage', 'ship']),
  targetStage: z.enum(PLANNING_STAGES).optional(),
  readRevision: z.string().min(1).optional(),
})

/** @riviere-role http-response-formatter */
export function parsePlanningStage(raw: string | undefined): PlanningStage | undefined {
  if (raw === undefined) {
    return undefined
  }
  return PLANNING_STAGES.find((stage) => stage === raw)
}

/** @riviere-role http-entrypoint */
export function createEpicDetailEntrypoint(
  input: EpicsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    const slug = readRequiredParameter(context, 'slug')
    if (!slug.found) {
      return slug.response
    }
    try {
      const workspace = await input.getEpicWorkspace.execute({ epicSlug: slug.value })
      return okResponse(context, {
        epic: workspace.epic,
        stageRail: workspace.stageRail,
        documents: workspace.documents,
        threads: workspace.threads,
        agentEdits: workspace.agentEdits,
        questions: workspace.questions,
        agentRequests: workspace.agentRequests,
      })
    } catch (error) {
      if (error instanceof EpicNotFoundError) {
        return notFoundResponse(context, error.message)
      }
      return unexpectedErrorResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createCreateEpicEntrypoint(
  input: EpicsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    if (input.readOnly) {
      return readOnlyResponse(context)
    }
    const body = await readValidatedBody(context, createEpicBodySchema)
    if (!body.valid) {
      return body.response
    }
    try {
      const result = await input.createEpic.execute({
        title: body.value.title,
        summary: body.value.summary,
        ...(body.value.slug === undefined ? {} : { slug: body.value.slug }),
      })
      return okResponse(context, result.epic)
    } catch (error) {
      if (error instanceof DuplicateEpicError) {
        return conflictResponse(context, error.message)
      }
      return unexpectedErrorResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createEpicStageEntrypoint(
  input: EpicsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    if (input.readOnly) {
      return readOnlyResponse(context)
    }
    const body = await readValidatedBody(context, stageBodySchema)
    if (!body.valid) {
      return body.response
    }
    const slug = readRequiredParameter(context, 'slug')
    if (!slug.found) {
      return slug.response
    }
    const targetStage = parsePlanningStage(body.value.targetStage)
    try {
      const result = await input.transitionEpicStage.execute({
        epicSlug: slug.value,
        action: body.value.action,
        targetStage,
        readRevision: body.value.readRevision,
      })
      const { leftOpen } = await input.closeMilestone(
        body.value.action === 'ship' ? result.epic.githubMilestone : undefined,
      )
      return leftOpen === undefined
        ? okResponse(context, result.epic)
        : unavailableResponse(context, `The epic is shipped. ${leftOpen}`)
    } catch (error) {
      if (error instanceof EpicNotFoundError) {
        return notFoundResponse(context, error.message)
      }
      if (
        error instanceof InvalidStageTransitionError ||
        error instanceof DocumentChangedSinceReadError
      ) {
        return conflictResponse(context, error.message)
      }
      if (error instanceof EpicRevisionConflictError) {
        return epicChangedResponse(context, error.message)
      }
      return unexpectedErrorResponse(context, error)
    }
  }
}
