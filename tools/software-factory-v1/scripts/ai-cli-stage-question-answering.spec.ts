import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  StageQuestionCliArgsUnreadable,
  StageQuestionCliFailed,
  StageQuestionCliNotConfigured,
  UnreadableModelAnswer,
  cliStageQuestionAnswering,
  stageQuestionCliOf,
  type StageQuestionCli,
} from './ai-cli-stage-question-answering'

const ANSWERING_ASSISTANT = `#!/usr/bin/env node
let stdin = ''
process.stdin.setEncoding('utf8')
process.stdin.on('data', (chunk) => {
  stdin += chunk
})
process.stdin.on('end', () => {
  process.stdout.write(JSON.stringify({ questions: [{ id: 'echoed', question: stdin, why: 'because' }] }))
})
`

const DOCUMENT_ASSISTANT = `#!/usr/bin/env node
process.stdin.resume()
process.stdin.on('end', () => {
  process.stdout.write('# A board nobody can read\\n\\n## The maintainer\\n')
})
`

const FENCED_DOCUMENT_ASSISTANT = `#!/usr/bin/env node
process.stdin.resume()
process.stdin.on('end', () => {
  process.stdout.write('\\u0060\\u0060\\u0060markdown\\n# A board nobody can read\\n\\n## The maintainer\\n\\u0060\\u0060\\u0060\\n')
})
`

const CODE_SAMPLE_ASSISTANT = `#!/usr/bin/env node
process.stdin.resume()
process.stdin.on('end', () => {
  process.stdout.write('# The store\\n\\n\\u0060\\u0060\\u0060ts\\nopen()\\n\\u0060\\u0060\\u0060\\n\\nThe last line.\\n')
})
`

const FENCED_ASSISTANT = `#!/usr/bin/env node
process.stdin.resume()
process.stdin.on('end', () => {
  process.stdout.write('Here they are:\\n\`\`\`json\\n{"questions":[]}\\n\`\`\`\\n')
})
`

const PROSE_ASSISTANT = `#!/usr/bin/env node
process.stdin.resume()
process.stdin.on('end', () => {
  process.stdout.write('I would rather not answer in JSON.\\n')
})
`

const UNCLOSED_ASSISTANT = `#!/usr/bin/env node
process.stdin.resume()
process.stdin.on('end', () => {
  process.stdout.write('\\u0060\\u0060\\u0060json\\n{"questions":[]}\\n')
})
`

const ONE_LINE_FENCE_ASSISTANT = `#!/usr/bin/env node
process.stdin.resume()
process.stdin.on('end', () => {
  process.stdout.write('\\u0060\\u0060\\u0060no-line-break-at-all')
})
`

const FAILING_ASSISTANT = `#!/usr/bin/env node
process.stdin.resume()
process.stdin.on('end', () => {
  process.stderr.write('the assistant is not signed in\\n')
  process.exit(3)
})
`

const HANGING_ASSISTANT = `#!/usr/bin/env node
process.stdin.resume()
setTimeout(() => {
  process.stdout.write('too late')
}, 30000)
`

const CHATTY_ASSISTANT = `#!/usr/bin/env node
process.stdin.resume()
process.stdin.on('end', () => {
  process.stdout.write('x'.repeat(2000000))
})
`

const ASSISTANT_THAT_STOPS_AT_ONCE = `#!/usr/bin/env node
process.exit(0)
`

const directories: string[] = []

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true })
  }
})

function assistant(command: string, contents: string): StageQuestionCli {
  const directory = mkdtempSync(path.join(tmpdir(), 'factory-stage-question-cli-'))
  directories.push(directory)
  const executable = path.join(directory, command)
  writeFileSync(executable, contents)
  chmodSync(executable, 0o755)
  return { command: executable, args: [], timeoutSeconds: 20 }
}

describe('cliStageQuestionAnswering.answerQuestions', () => {
  it('returns the JSON the assistant answers to the prompt it reads on stdin', async () => {
    const answering = cliStageQuestionAnswering(assistant('answering', ANSWERING_ASSISTANT))

    await expect(answering.answerQuestions('who opens the board?')).resolves.toStrictEqual({
      questions: [{ id: 'echoed', question: 'who opens the board?', why: 'because' }],
    })
  })

  it('returns the JSON inside the code fence of an answer', async () => {
    const answering = cliStageQuestionAnswering(assistant('fenced', FENCED_ASSISTANT))

    await expect(answering.answerQuestions('the prompt')).resolves.toStrictEqual({ questions: [] })
  })

  it('throws UnreadableModelAnswer for a code fence that is never closed', async () => {
    const answering = cliStageQuestionAnswering(assistant('unclosed', UNCLOSED_ASSISTANT))

    await expect(answering.answerQuestions('the prompt')).rejects.toThrow(UnreadableModelAnswer)
  })

  it('throws UnreadableModelAnswer for a code fence on one line', async () => {
    const answering = cliStageQuestionAnswering(
      assistant('one-line-fence', ONE_LINE_FENCE_ASSISTANT),
    )

    await expect(answering.answerQuestions('the prompt')).rejects.toThrow(UnreadableModelAnswer)
  })

  it('throws UnreadableModelAnswer for an answer without JSON', async () => {
    const answering = cliStageQuestionAnswering(assistant('prose', PROSE_ASSISTANT))

    await expect(answering.answerQuestions('the prompt')).rejects.toThrow(UnreadableModelAnswer)
  })

  it('throws an error with the exit code and the stderr text of the assistant', async () => {
    const answering = cliStageQuestionAnswering(assistant('failing', FAILING_ASSISTANT))

    await expect(answering.answerQuestions('the prompt')).rejects.toThrow(
      /exit code 3: the assistant is not signed in/u,
    )
  })

  it('throws StageQuestionCliFailed when the command does not exist', async () => {
    const answering = cliStageQuestionAnswering({
      command: 'no-such-assistant-at-all',
      args: [],
      timeoutSeconds: 20,
    })

    await expect(answering.answerQuestions('the prompt')).rejects.toThrow(StageQuestionCliFailed)
  })

  it('throws an error when the assistant does not answer within the timeout', async () => {
    const answering = cliStageQuestionAnswering({
      ...assistant('hanging', HANGING_ASSISTANT),
      timeoutSeconds: 0.2,
    })

    await expect(answering.answerQuestions('the prompt')).rejects.toThrow(/no answer within 0.2s/u)
  })

  it('throws an error for an answer that is larger than the factory reads', async () => {
    const answering = cliStageQuestionAnswering(assistant('chatty', CHATTY_ASSISTANT))

    await expect(answering.answerQuestions('the prompt')).rejects.toThrow(
      /grew past the size the factory reads/u,
    )
  })

  it('throws UnreadableModelAnswer when the assistant stops without reading the prompt', async () => {
    const answering = cliStageQuestionAnswering(
      assistant('stops-at-once', ASSISTANT_THAT_STOPS_AT_ONCE),
    )

    await expect(answering.answerQuestions('x'.repeat(200000))).rejects.toThrow(
      UnreadableModelAnswer,
    )
  })
})

describe('cliStageQuestionAnswering.answerDocument', () => {
  it('returns the markdown the assistant wrote unchanged', async () => {
    const answering = cliStageQuestionAnswering(assistant('document', DOCUMENT_ASSISTANT))

    await expect(answering.answerDocument('the prompt')).resolves.toBe(
      '# A board nobody can read\n\n## The maintainer',
    )
  })

  it('returns the markdown inside the code fence of a document', async () => {
    const answering = cliStageQuestionAnswering(
      assistant('fenced-document', FENCED_DOCUMENT_ASSISTANT),
    )

    await expect(answering.answerDocument('the prompt')).resolves.toBe(
      '# A board nobody can read\n\n## The maintainer',
    )
  })

  it('returns the whole of a document that has a code sample', async () => {
    const answering = cliStageQuestionAnswering(assistant('code-sample', CODE_SAMPLE_ASSISTANT))

    await expect(answering.answerDocument('the prompt')).resolves.toBe(
      '# The store\n\n```ts\nopen()\n```\n\nThe last line.',
    )
  })

  it('throws an error with the exit code and the stderr text of the assistant', async () => {
    const answering = cliStageQuestionAnswering(assistant('failing-document', FAILING_ASSISTANT))

    await expect(answering.answerDocument('the prompt')).rejects.toThrow(
      /exit code 3: the assistant is not signed in/u,
    )
  })
})

describe('stageQuestionCliOf', () => {
  it('reads the command with its arguments from the environment', () => {
    expect(
      stageQuestionCliOf({
        FACTORY_STAGE_QUESTION_CLI: 'pi',
        FACTORY_STAGE_QUESTION_CLI_ARGS: '["--print","--mode","text"]',
      }),
    ).toStrictEqual({ command: 'pi', args: ['--print', '--mode', 'text'], timeoutSeconds: 600 })
  })

  it('returns the command without arguments when the environment names none', () => {
    expect(stageQuestionCliOf({ FACTORY_STAGE_QUESTION_CLI: 'pi' })).toStrictEqual({
      command: 'pi',
      args: [],
      timeoutSeconds: 600,
    })
  })

  it('throws StageQuestionCliNotConfigured when the environment names no assistant', () => {
    expect(() => stageQuestionCliOf({})).toThrow(StageQuestionCliNotConfigured)
  })

  it('throws StageQuestionCliArgsUnreadable for arguments that are a JSON object', () => {
    expect(() =>
      stageQuestionCliOf({
        FACTORY_STAGE_QUESTION_CLI: 'pi',
        FACTORY_STAGE_QUESTION_CLI_ARGS: '{"print":true}',
      }),
    ).toThrow(StageQuestionCliArgsUnreadable)
  })

  it('throws StageQuestionCliArgsUnreadable for a JSON array of numbers', () => {
    expect(() =>
      stageQuestionCliOf({
        FACTORY_STAGE_QUESTION_CLI: 'pi',
        FACTORY_STAGE_QUESTION_CLI_ARGS: '[1,2]',
      }),
    ).toThrow(StageQuestionCliArgsUnreadable)
  })

  it('throws StageQuestionCliArgsUnreadable for arguments that are not JSON', () => {
    expect(() =>
      stageQuestionCliOf({
        FACTORY_STAGE_QUESTION_CLI: 'pi',
        FACTORY_STAGE_QUESTION_CLI_ARGS: '--print',
      }),
    ).toThrow(StageQuestionCliArgsUnreadable)
  })
})
