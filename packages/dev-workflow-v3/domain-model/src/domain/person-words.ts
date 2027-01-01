/**
 * Everything that a person said to an agent so far, oldest first.
 *
 * @riviere-role value-object
 */
export class PersonWords {
  declare private readonly brand: 'PersonWords'

  private constructor(private readonly said: readonly string[]) {}

  static from(said: readonly string[]): PersonWords {
    return new PersonWords(said)
  }

  /** The lines that remind an agent of it, or no lines when the person said nothing. */
  reminder(): readonly string[] {
    if (this.said.length === 0) return []
    return [
      'This is everything that the person said before, oldest first:',
      ...this.said.map((words) => `<person>\n${words}\n</person>`),
      '',
    ]
  }
}
