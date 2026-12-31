/** @riviere-role value-object */
export class StepAnomalyBudget {
  declare private readonly brand: 'StepAnomalyBudget'

  private constructor(private readonly maxDurationSeconds: number) {}

  static fromSeconds(seconds: number): StepAnomalyBudget {
    return new StepAnomalyBudget(seconds)
  }

  isExceeded(durationSeconds: number): boolean {
    return durationSeconds > this.maxDurationSeconds
  }
}
