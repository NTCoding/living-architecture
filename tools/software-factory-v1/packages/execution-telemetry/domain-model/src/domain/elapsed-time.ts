const MILLISECONDS_PER_SECOND = 1000

interface Period {
  readonly startedAt: string
  readonly endedAt: string
}

/** @riviere-role value-object */
export class ElapsedTime {
  declare private readonly brand: 'ElapsedTime'

  private constructor(private readonly milliseconds: number) {}

  static fromTimestamps(startedAt: string, endedAt: string): ElapsedTime {
    return ElapsedTime.fromMilliseconds(Date.parse(endedAt) - Date.parse(startedAt))
  }

  static fromMilliseconds(milliseconds: number): ElapsedTime {
    return new ElapsedTime(milliseconds > 0 ? milliseconds : 0)
  }

  /** The time in which at least one of the periods was going on, in the order of their starts. */
  static fromPeriods(periods: readonly Period[]): ElapsedTime {
    const { total } = periods.reduce(
      (counted, period) => {
        const startedAt = Math.max(Date.parse(period.startedAt), counted.until)
        const endedAt = Math.max(Date.parse(period.endedAt), startedAt)
        return { total: counted.total + endedAt - startedAt, until: endedAt }
      },
      { total: 0, until: Number.NEGATIVE_INFINITY },
    )
    return ElapsedTime.fromMilliseconds(total)
  }

  inMilliseconds(): number {
    return this.milliseconds
  }

  inSeconds(): number {
    return Math.round(this.milliseconds / MILLISECONDS_PER_SECOND)
  }
}
