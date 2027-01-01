import { ShellProgram } from './shell-program'

const SINGLE_QUOTED = /'[^']*'/
const DOUBLE_QUOTED = /"(?:[^"\\]|\\[\s\S])*"/
const ESCAPED = /\\[\s\S]/
const REDIRECTION = /\d?>{1,2}(?:&[\d-]?|\|)?/
const SEPARATOR = /\$\(|[;|&()`\n]/
const SPACE = /[^\S\n]+/
const PLAIN = /[^\s'"\\;|&()`>$]+/
const ANY_OTHER = /[\s\S]/
/** The shell leaves it out, so it neither adds a word nor ends one. */
const LINE_CONTINUATION = '\\\n'

const TOKEN = new RegExp(
  [SINGLE_QUOTED, DOUBLE_QUOTED, ESCAPED, REDIRECTION, SEPARATOR, SPACE, PLAIN, ANY_OTHER]
    .map((pattern) => pattern.source)
    .join('|'),
  'g',
)

const SEPARATORS: readonly string[] = [';', '|', '&', '(', ')', '`', '\n', '$(']

const SHELLS: readonly string[] = ['bash', 'eval', 'sh', 'zsh']

const SUBSTITUTION = /\$\([^()]*\)|`[^`]*`/g

type Reading = {
  readonly programs: readonly ShellProgram[]
  readonly words: readonly string[]
  readonly outputs: readonly string[]
  readonly word: string | null
  readonly isOutput: boolean
}

const NOTHING_READ: Reading = {
  programs: [],
  words: [],
  outputs: [],
  word: null,
  isOutput: false,
}

/**
 * A command for a shell, split into the programs that it starts.
 *
 * @riviere-role value-object
 */
export class ShellCommand {
  declare private readonly brand: 'ShellCommand'

  private constructor(private readonly started: readonly ShellProgram[]) {}

  static parse(text: string): ShellCommand {
    return new ShellCommand(programsIn(text))
  }

  programs(): readonly ShellProgram[] {
    return this.started
  }
}

function programsIn(text: string): readonly ShellProgram[] {
  const read = [...text.matchAll(TOKEN)].reduce(
    (reading, [token]) => readToken(reading, token),
    NOTHING_READ,
  )
  return endProgram(read).programs
}

function readToken(reading: Reading, token: string): Reading {
  if (token === LINE_CONTINUATION) return reading
  if (SEPARATORS.includes(token)) return endProgram(reading)
  if (/^\s+$/.test(token)) return endWord(reading)
  if (/^\d?>/.test(token)) {
    return { ...endWord(reading), isOutput: !/&[\d-]$/.test(token) }
  }
  return {
    ...reading,
    programs: [...reading.programs, ...substitutedIn(token)],
    word: reading.word === null ? unquoted(token) : `${reading.word}${unquoted(token)}`,
  }
}

function endWord(reading: Reading): Reading {
  const { word, isOutput, words, outputs } = reading
  if (word === null) return reading
  return isOutput
    ? { ...reading, word: null, isOutput: false, outputs: [...outputs, word] }
    : { ...reading, word: null, words: [...words, word] }
}

function endProgram(reading: Reading): Reading {
  const { programs, words, outputs } = endWord(reading)
  return {
    ...NOTHING_READ,
    programs: [...programs, ...startedBy(words, outputs)],
  }
}

function startedBy(words: readonly string[], outputs: readonly string[]): readonly ShellProgram[] {
  if (words.length === 0 && outputs.length === 0) return []
  const program = ShellProgram.from(words, outputs)
  if (!SHELLS.includes(program.name())) return [program]
  const texts = program.arguments().filter((word) => !word.startsWith('-'))
  return [program, ...texts.flatMap(programsIn)]
}

/** The programs that the shell starts inside a double-quoted text. */
function substitutedIn(token: string): readonly ShellProgram[] {
  if (!token.startsWith('"')) return []
  return [...token.matchAll(SUBSTITUTION)].flatMap(([substitution]) =>
    programsIn(substitution.replaceAll(/^(?:\$\(|`)|[)`]$/g, '')),
  )
}

function unquoted(token: string): string {
  if (token.startsWith("'")) return token.length > 1 ? token.slice(1, -1) : ''
  if (token.startsWith('"')) return token.slice(1, -1).replaceAll(/\\(["\\$`])/g, '$1')
  if (token.startsWith('\\')) return token.slice(1)
  return token
}
