import {
  DocumentNotDraftableError,
  DocumentRevisionConflictError,
} from '@software-factory/planning-domain-model'
import {
  EpicNotFoundError,
  EpicRevisionConflictError,
  PlanningDocumentMissingError,
  type ReadPlanningDocument,
  type WritePlanningDocument,
} from '@software-factory/planning-use-cases'
import {
  DOCUMENT_STATUSES,
  PLANNING_DOCUMENT_TYPES,
  type PlanningDocumentType,
} from '@software-factory/planning-published-language'
import type { Context } from 'hono'
import { z } from 'zod'
import { readRequiredParameter, readValidatedBody } from '../../../../infra/http/http-requests'
import {
  conflictResponse,
  epicChangedResponse,
  errorResponse,
  notFoundResponse,
  okResponse,
  readOnlyResponse,
  unexpectedErrorResponse,
} from '../../../../infra/http/http-responses'

/** @riviere-role command-use-case-input */
export interface DocumentsEntrypointInput {
  readonly readPlanningDocument: ReadPlanningDocument
  readonly writePlanningDocument: WritePlanningDocument
  readonly readOnly: boolean
}

const writeDocumentBodySchema = z.object({
  markdown: z.string(),
  expectedRevision: z.string().min(1),
  status: z.enum(DOCUMENT_STATUSES).optional(),
})

/** @riviere-role http-response-formatter */
export function parsePlanningDocumentType(raw: string | undefined): PlanningDocumentType | null {
  const matched = PLANNING_DOCUMENT_TYPES.find((docType) => docType === raw)
  if (matched === undefined) {
    return null
  }
  return matched
}

/** @riviere-role http-entrypoint */
export function createReadDocumentEntrypoint(
  input: DocumentsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    const slug = readRequiredParameter(context, 'slug')
    if (!slug.found) {
      return slug.response
    }
    const docType = parsePlanningDocumentType(context.req.param('docType'))
    if (docType === null) {
      return notFoundResponse(context, 'That planning document type does not exist.')
    }
    try {
      const result = await input.readPlanningDocument.execute({
        epicSlug: slug.value,
        docType,
      })
      return okResponse(context, result.document)
    } catch (error) {
      if (error instanceof EpicNotFoundError || error instanceof PlanningDocumentMissingError) {
        return notFoundResponse(context, error.message)
      }
      return unexpectedErrorResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createWriteDocumentEntrypoint(
  input: DocumentsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    if (input.readOnly) {
      return readOnlyResponse(context)
    }
    const slug = readRequiredParameter(context, 'slug')
    if (!slug.found) {
      return slug.response
    }
    const docType = parsePlanningDocumentType(context.req.param('docType'))
    if (docType === null) {
      return notFoundResponse(context, 'That planning document type does not exist.')
    }
    const body = await readValidatedBody(context, writeDocumentBodySchema)
    if (!body.valid) {
      return body.response
    }
    try {
      const result = await input.writePlanningDocument.execute({
        epicSlug: slug.value,
        docType,
        markdown: body.value.markdown,
        expectedRevision: body.value.expectedRevision,
        ...(body.value.status === undefined ? {} : { status: body.value.status }),
      })
      return okResponse(context, {
        status: 'saved',
        document: result.document,
        detachedThreadIds: result.detachedThreadIds,
      })
    } catch (error) {
      if (error instanceof DocumentRevisionConflictError) {
        return conflictResponse(context, error.message)
      }
      if (error instanceof DocumentNotDraftableError) {
        return errorResponse(context, 409, 'not-draftable', error.message)
      }
      if (error instanceof EpicRevisionConflictError) {
        return epicChangedResponse(context, error.message)
      }
      if (error instanceof EpicNotFoundError || error instanceof PlanningDocumentMissingError) {
        return notFoundResponse(context, error.message)
      }
      return unexpectedErrorResponse(context, error)
    }
  }
}
