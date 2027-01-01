/**
 * @riviere-role ui-client
 * Reads again after each change, one read at a time. A change during a read starts one more read
 * once that read has ended, so the last read always knows the last change.
 */
export class RepeatedRead {
  private changed = false
  private reading = false
  private stopped = false

  constructor(private readonly readOnce: () => Promise<void>) {}

  async readAgain(): Promise<void> {
    this.changed = true
    if (this.reading) {
      return
    }
    this.reading = true
    await this.readUntilNothingChanged()
    this.reading = false
  }

  stop(): void {
    this.stopped = true
  }

  isStopped(): boolean {
    return this.stopped
  }

  private async readUntilNothingChanged(): Promise<void> {
    if (!this.changed || this.stopped) {
      return
    }
    this.changed = false
    await this.readOnce()
    await this.readUntilNothingChanged()
  }
}
