import { parsePlanningDocumentSnapshot } from '@software-factory/planning-published-language'
import { z } from 'zod'
import type { FactoryDocumentWriteOutcome } from './factory-client'
import { FactoryHttpError, readFailure, unwrap } from './factory-http-error'

const savedDocumentSchema = z.object({
  status: z.literal('saved'),
  document: z.unknown(),
  detachedThreadIds: z.array(z.string()),
})

/** @riviere-role ui-client */
export function parseSavedDocumentResponse(raw: unknown): FactoryDocumentWriteOutcome {
  const parsed = savedDocumentSchema.safeParse(raw)
  if (!parsed.success) {
    throw new FactoryHttpError(500, 'invalid-response', parsed.error.message)
  }
  return {
    status: 'saved',
    document: unwrap(parsePlanningDocumentSnapshot(parsed.data.document), 'planning document'),
    detachedThreadIds: parsed.data.detachedThreadIds,
  }
}

/**
 * @riviere-role ui-client
 * A document can be refused because somebody else saved it first, which the page can recover from,
 * or for a reason of the factory itself, such as read only mode, which is a failure like any other.
 */
export async function readConflict(response: Response): Promise<FactoryDocumentWriteOutcome> {
  const failure = await readFailure(response)
  if (failure.code !== 'conflict') {
    throw failure
  }
  return { status: 'conflict' }
}
