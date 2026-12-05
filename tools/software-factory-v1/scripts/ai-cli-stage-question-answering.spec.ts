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

describe('cliStageQuestionAnswering', () => {
  it('sends prompt on stdin to the configured assistant, parsing its JSON response', async () => {
    const answering = cliStageQuestionAnswering(assistant('answering', ANSWERING_ASSISTANT))

    await expect(answering.answerQuestions('who opens the board?')).resolves.toStrictEqual({
      questions: [{ id: 'echoed', question: 'who opens the board?', why: 'because' }],
    })
  })

  it('reads an answer the assistant fenced as JSON', async () => {
    const answering = cliStageQuestionAnswering(assistant('fenced', FENCED_ASSISTANT))

    await expect(answering.answerQuestions('the prompt')).resolves.toStrictEqual({ questions: [] })
  })

  it('refuses an answer whose fence the assistant never closed', async () => {
    const answering = cliStageQuestionAnswering(assistant('unclosed', UNCLOSED_ASSISTANT))

    await expect(answering.answerQuestions('the prompt')).rejects.toThrow(UnreadableModelAnswer)
  })

  it('refuses an answer whose fence carries no line of its own', async () => {
    const answering = cliStageQuestionAnswering(
      assistant('one-line-fence', ONE_LINE_FENCE_ASSISTANT),
    )

    await expect(answering.answerQuestions('the prompt')).rejects.toThrow(UnreadableModelAnswer)
  })

  it('refuses an answer that carries no JSON', async () => {
    const answering = cliStageQuestionAnswering(assistant('prose', PROSE_ASSISTANT))

    await expect(answering.answerQuestions('the prompt')).rejects.toThrow(UnreadableModelAnswer)
  })

  it('fails with what the assistant said when it stops unsuccessfully', async () => {
    const answering = cliStageQuestionAnswering(assistant('failing', FAILING_ASSISTANT))

    await expect(answering.answerQuestions('the prompt')).rejects.toThrow(
      /exit code 3: the assistant is not signed in/u,
    )
  })

  it('fails when the assistant is not on this machine', async () => {
    const answering = cliStageQuestionAnswering({
      command: 'no-such-assistant-at-all',
      args: [],
      timeoutSeconds: 20,
    })

    await expect(answering.answerQuestions('the prompt')).rejects.toThrow(StageQuestionCliFailed)
  })

  it('gives up on an assistant that never answers', async () => {
    const answering = cliStageQuestionAnswering({
      ...assistant('hanging', HANGING_ASSISTANT),
      timeoutSeconds: 0.2,
    })

    await expect(answering.answerQuestions('the prompt')).rejects.toThrow(/no answer within 0.2s/u)
  })

  it('refuses an answer that grew past the size the factory reads', async () => {
    const answering = cliStageQuestionAnswering(assistant('chatty', CHATTY_ASSISTANT))

    await expect(answering.answerQuestions('the prompt')).rejects.toThrow(
      /grew past the size the factory reads/u,
    )
  })

  it('survives an assistant that stops without reading the prompt', async () => {
    const answering = cliStageQuestionAnswering(
      assistant('stops-at-once', ASSISTANT_THAT_STOPS_AT_ONCE),
    )

    await expect(answering.answerQuestions('x'.repeat(200000))).rejects.toThrow(
      UnreadableModelAnswer,
    )
  })
})

describe('cliStageQuestionAnswering documents', () => {
  it("answers a draft with the assistant's own words, as the markdown the prompt asked for", async () => {
    const answering = cliStageQuestionAnswering(assistant('document', DOCUMENT_ASSISTANT))

    await expect(answering.answerDocument('the prompt')).resolves.toBe(
      '# A board nobody can read\n\n## The maintainer',
    )
  })

  it('reads a document the assistant fenced as the document itself', async () => {
    const answering = cliStageQuestionAnswering(
      assistant('fenced-document', FENCED_DOCUMENT_ASSISTANT),
    )

    await expect(answering.answerDocument('the prompt')).resolves.toBe(
      '# A board nobody can read\n\n## The maintainer',
    )
  })

  it('fails with what the assistant said when it stops before answering a draft', async () => {
    const answering = cliStageQuestionAnswering(assistant('failing-document', FAILING_ASSISTANT))

    await expect(answering.answerDocument('the prompt')).rejects.toThrow(
      /exit code 3: the assistant is not signed in/u,
    )
  })
})

describe('stageQuestionCliOf', () => {
  it('parses CLI command with arguments from environment variables', () => {
    expect(
      stageQuestionCliOf({
        FACTORY_STAGE_QUESTION_CLI: 'pi',
        FACTORY_STAGE_QUESTION_CLI_ARGS: '["--print","--mode","text"]',
      }),
    ).toStrictEqual({ command: 'pi', args: ['--print', '--mode', 'text'], timeoutSeconds: 180 })
  })

  it('asks the command on its own when the run names no arguments', () => {
    expect(stageQuestionCliOf({ FACTORY_STAGE_QUESTION_CLI: 'pi' })).toStrictEqual({
      command: 'pi',
      args: [],
      timeoutSeconds: 180,
    })
  })

  it('fails when the run names no assistant', () => {
    expect(() => stageQuestionCliOf({})).toThrow(StageQuestionCliNotConfigured)
  })

  it('fails when the arguments are not a JSON array of strings', () => {
    expect(() =>
      stageQuestionCliOf({
        FACTORY_STAGE_QUESTION_CLI: 'pi',
        FACTORY_STAGE_QUESTION_CLI_ARGS: '{"print":true}',
      }),
    ).toThrow(StageQuestionCliArgsUnreadable)
  })

  it('fails when the arguments are JSON but not strings', () => {
    expect(() =>
      stageQuestionCliOf({
        FACTORY_STAGE_QUESTION_CLI: 'pi',
        FACTORY_STAGE_QUESTION_CLI_ARGS: '[1,2]',
      }),
    ).toThrow(StageQuestionCliArgsUnreadable)
  })

  it('fails when the arguments are not JSON at all', () => {
    expect(() =>
      stageQuestionCliOf({
        FACTORY_STAGE_QUESTION_CLI: 'pi',
        FACTORY_STAGE_QUESTION_CLI_ARGS: '--print',
      }),
    ).toThrow(StageQuestionCliArgsUnreadable)
  })
})
