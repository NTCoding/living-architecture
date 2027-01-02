/** @riviere-role cli-error */
export class FactoryPlanUsageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FactoryPlanUsageError'
  }
}

function describeFailure(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** @riviere-role cli-error-handler */
export function reportFactoryPlanFailure(error: unknown): number {
  console.error(`factory-plan: ${describeFailure(error)}`)
  return error instanceof FactoryPlanUsageError ? 2 : 1
}
