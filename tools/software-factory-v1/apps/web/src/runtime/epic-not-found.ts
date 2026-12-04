import { EpicNotFoundError } from '@software-factory/planning-use-cases'
import { FactoryHttpError, isNotFoundStatus } from './http-factory-parsers'

/**
 * A page that names an epic the factory does not hold has no epic to show, which is not a failure to
 * report. The server names it with a 404 and the demo data with its own error, so both read the same.
 * @riviere-role ui-client
 */
export function isEpicNotFoundError(error: unknown): boolean {
  if (error instanceof FactoryHttpError) {
    return isNotFoundStatus(error.status)
  }
  return error instanceof EpicNotFoundError
}
