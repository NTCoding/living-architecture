/** Words that start another program, so the program is the word after them. */
const STARTERS: readonly string[] = [
  '!',
  '{',
  'builtin',
  'command',
  'do',
  'elif',
  'else',
  'env',
  'exec',
  'if',
  'nohup',
  'sudo',
  'then',
  'time',
  'timeout',
  'until',
  'while',
  'xargs',
]

const ASSIGNMENT = /^[A-Za-z_]\w*=/

const ARGUMENT_OF_A_STARTER = /^(?:-.*|\d+[smh]?|\{\})$/

/**
 * One program that a shell command starts.
 *
 * @riviere-role value-object
 */
export class ShellProgram {
  declare private readonly brand: 'ShellProgram'

  private constructor(
    private readonly words: readonly string[],
    private readonly start: number,
    private readonly files: readonly string[],
  ) {}

  /** The words between 2 separators of the shell, with the files that it writes the output to. */
  static from(words: readonly string[], outputs: readonly string[]): ShellProgram {
    const first = words.findIndex((word, index) => !isBeforeTheProgram(word, index))
    return new ShellProgram(words, first === -1 ? words.length : first, outputs)
  }

  /** The program without its folder, or an empty text when only variables are set. */
  name(): string {
    const [path = ''] = this.words.slice(this.start)
    return path.slice(path.lastIndexOf('/') + 1)
  }

  arguments(): readonly string[] {
    return this.words.slice(this.start + 1)
  }

  /** The variables that only this program sees. */
  assignments(): readonly string[] {
    return this.words.slice(0, this.start).filter((word) => ASSIGNMENT.test(word))
  }

  outputs(): readonly string[] {
    return this.files
  }

  /** What comes after the name of a program, also when another program starts it. */
  callsOf(program: string): readonly (readonly string[])[] {
    return this.words.flatMap((word, index) =>
      word === program || word.endsWith(`/${program}`) ? [this.words.slice(index + 1)] : [],
    )
  }
}

function isBeforeTheProgram(word: string, index: number): boolean {
  return (
    STARTERS.includes(word) ||
    ASSIGNMENT.test(word) ||
    (index > 0 && ARGUMENT_OF_A_STARTER.test(word))
  )
}
