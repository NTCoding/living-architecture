/**
 * The files of a repository that tell an agent how to work. The ones in a pull request from a fork
 * were written by an outsider, so no agent may follow them.
 *
 * @riviere-role value-object
 */
export class RepositoryInstructions {
  declare private readonly brand: 'RepositoryInstructions'

  private constructor(
    private readonly names: readonly string[],
    private readonly directories: readonly string[],
  ) {}

  static singleton(): RepositoryInstructions {
    return new RepositoryInstructions(
      ['AGENTS.md', 'CLAUDE.md'],
      [
        '.agents',
        '.claude',
        '.riviere',
        'docs',
        'project-memory',
        'tools/software-factory-v1/artifacts',
      ],
    )
  }

  /** The names of the files that count in every folder. */
  fileNames(): readonly string[] {
    return this.names
  }

  /** The folders in which every file counts. */
  folders(): readonly string[] {
    return this.directories
  }
}
