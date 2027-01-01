import type {
  RunActivity,
  ToolCallEntry,
} from '@software-factory/execution-telemetry-published-language'
import { ElapsedTime } from './elapsed-time'

interface ToolWords {
  readonly now: string
  readonly before: string
}

const WORDS_BY_TOOL: ReadonlyMap<string, ToolWords> = new Map([
  ['execute_command', { now: 'Running a command', before: 'ran a command' }],
  ['get_process_output', { now: 'Waiting for a command', before: 'waited for a command' }],
  ['read_file', { now: 'Reading a file', before: 'read a file' }],
  ['grep', { now: 'Searching the code', before: 'searched the code' }],
  ['list_files', { now: 'Looking through a folder', before: 'looked through a folder' }],
  ['edit_file', { now: 'Editing a file', before: 'edited a file' }],
  ['write_file', { now: 'Writing a file', before: 'wrote a file' }],
])

const TEST_WORDS: ToolWords = { now: 'Running the tests', before: 'ran the tests' }
const OTHER_TOOL_WORDS: ToolWords = { now: 'Using a tool', before: 'used a tool' }

/** Words like "test" are also in the message of a commit and in the names of files. */
const TEST_COMMAND_PATTERN =
  /(?:^|[;&|])\s*(?:pnpm|npm|npx)\s(?:[^;&|"']*[\s,=:])?(?:test|vitest)(?![\w/.-])/

/**
 * One time that an agent used a tool.
 * @riviere-role value-object
 */
export class RecordedToolCall {
  declare private readonly brand: 'RecordedToolCall'

  private constructor(
    private readonly toolName: string,
    private readonly startedAt: string,
    private readonly endedAt: string | null,
    private readonly subject: string | undefined,
  ) {}

  static fromRecording(recording: {
    readonly toolName: string
    readonly startedAt: string
    readonly endedAt: string | null
    /** The command, the file or the words that the tool got. */
    readonly subject: string | undefined
  }): RecordedToolCall {
    const { toolName, startedAt, endedAt, subject } = recording
    return new RecordedToolCall(toolName, startedAt, endedAt, subject)
  }

  isSince(startedAt: string): boolean {
    return this.startedAt >= startedAt
  }

  /** An agent thinks between two tool calls, and that takes longer than most of the calls. */
  activity(): RunActivity {
    const words = this.words()
    return {
      doing: this.endedAt === null ? words.now : `The agent is thinking. It last ${words.before}`,
      ...(this.subject === undefined ? {} : { subject: this.subject }),
    }
  }

  toEntry(index: number): ToolCallEntry {
    return {
      index,
      toolName: this.toolName,
      startedAt: this.startedAt,
      ...(this.endedAt === null
        ? {}
        : {
            durationMs: ElapsedTime.fromTimestamps(this.startedAt, this.endedAt).inMilliseconds(),
          }),
      ...(this.subject === undefined ? {} : { subject: this.subject }),
    }
  }

  private words(): ToolWords {
    const command = this.toolName === 'execute_command' ? this.subject : undefined
    if (command !== undefined && TEST_COMMAND_PATTERN.test(command)) {
      return TEST_WORDS
    }
    return WORDS_BY_TOOL.get(this.toolName) ?? OTHER_TOOL_WORDS
  }
}
