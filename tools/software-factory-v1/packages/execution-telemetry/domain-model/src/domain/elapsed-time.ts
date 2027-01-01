const MILLISECONDS_PER_SECOND = 1000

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

  inMilliseconds(): number {
    return this.milliseconds
  }

  inSeconds(): number {
    return Math.round(this.milliseconds / MILLISECONDS_PER_SECOND)
  }
}
