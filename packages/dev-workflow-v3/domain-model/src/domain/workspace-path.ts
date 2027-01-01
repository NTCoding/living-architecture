const SECRET_FILE = /^\.env(?:\.[\w.-]+)?$/

const HOME = /^(?:~|\$HOME|\$\{HOME\})(?:\/|$)/

/**
 * A path that an agent uses in its workspace.
 *
 * @riviere-role value-object
 */
export class WorkspacePath {
  declare private readonly brand: 'WorkspacePath'

  private constructor(
    private readonly workspacePath: string,
    private readonly path: string,
  ) {}

  /** The folder that the agent works in. */
  static from(workspacePath: string): WorkspacePath {
    return new WorkspacePath(workspacePath, withoutDots(workspacePath))
  }

  /** The path that an agent means when it writes this text in this folder. */
  join(text: string): WorkspacePath {
    const isAbsolute = text.startsWith('/') || HOME.test(text)
    return new WorkspacePath(
      this.workspacePath,
      isAbsolute ? withoutDots(text) : withoutDots(`${this.path}/${text}`),
    )
  }

  value(): string {
    return this.path
  }

  /**
   * Whether the path is a file of a person. A path under another top folder, like /opt or the /api
   * of a route, isn't one.
   */
  isOutsideTheWorkspace(): boolean {
    if (HOME.test(this.path)) return true
    const workspace = withoutDots(this.workspacePath)
    const isInside = this.path === workspace || this.path.startsWith(`${workspace}/`)
    return !isInside && topFolderOf(this.path) === topFolderOf(workspace)
  }

  /** Whether the path is a file with secrets, also when a commit is in front of it. */
  isSecret(): boolean {
    return this.path.split(/[/:]/).some((part) => SECRET_FILE.test(part))
  }
}

function topFolderOf(path: string): string {
  return path.split('/').slice(0, 2).join('/')
}

function withoutDots(path: string): string {
  return path
    .split('/')
    .reduce<readonly string[]>((parts, part, index) => {
      if (part === '..') return parts.length > 1 ? parts.slice(0, -1) : parts
      return part === '.' || (part === '' && index > 0) ? parts : [...parts, part]
    }, [])
    .join('/')
}
