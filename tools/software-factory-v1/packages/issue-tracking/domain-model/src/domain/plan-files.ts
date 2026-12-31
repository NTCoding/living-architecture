/** What a person approves. The other files of a plan change with every comment and every answer. */
const DOCUMENT = /\.md$/u

/**
 * @riviere-role value-object
 * The files of one epic's plan in one place, such as the main branch. Each file has the id that git
 * gives to its contents.
 */
export class PlanFiles {
  declare private readonly brand: 'PlanFiles'

  private constructor(private readonly idsByPath: ReadonlyMap<string, string>) {}

  static fromIds(idsByPath: ReadonlyMap<string, string>): PlanFiles {
    return new PlanFiles(idsByPath)
  }

  hasDocuments(): boolean {
    return this.documentPaths().length > 0
  }

  hasSameDocumentsAs(other: PlanFiles): boolean {
    return [...this.documentPaths(), ...other.documentPaths()].every(
      (path) => this.idsByPath.get(path) === other.idsByPath.get(path),
    )
  }

  /** The files that have to be written and removed to turn the earlier plan into this one. */
  changesSince(earlier: PlanFiles): {
    readonly written: readonly string[]
    readonly removed: readonly string[]
  } {
    return {
      written: [...this.idsByPath]
        .filter(([path, id]) => earlier.idsByPath.get(path) !== id)
        .map(([path]) => path),
      removed: [...earlier.idsByPath.keys()].filter((path) => !this.idsByPath.has(path)),
    }
  }

  private documentPaths(): readonly string[] {
    return [...this.idsByPath.keys()].filter((path) => DOCUMENT.test(path))
  }
}
