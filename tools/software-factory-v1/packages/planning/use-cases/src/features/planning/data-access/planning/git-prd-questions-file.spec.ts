import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { replaceFilesystemFileSet } from '../../../../infra/external-clients/node-fs/node-fs-file-set'
import { GitPrdFileContentError } from './git-prd-file-content-error'
import { gitPrdQuestionsFileChanges, readGitPrdQuestionsFiles } from './git-prd-questions-file'

const temporaryDirectories: string[] = []

async function createEpicDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'sf-git-prd-questions-'))
  temporaryDirectories.push(directory)
  await mkdir(join(directory, 'questions'), { recursive: true })
  return directory
}

async function saveQuestions(
  directoryPath: string,
  questions: Parameters<typeof gitPrdQuestionsFileChanges>[1],
): Promise<void> {
  await replaceFilesystemFileSet(
    { directoryPath, journalPath: `${directoryPath}.undo.json` },
    await gitPrdQuestionsFileChanges(directoryPath, questions),
  )
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

const PROBLEM_DEFINITION_QUESTIONS = `epicSlug: epic-a
stage: problem-definition
updatedAt: 2026-11-30T10:00:00.000Z
questions:
  - id: q-who
    round: 1
    question: Who has the problem?
    answer: Maintainers.
    answeredAt: 2026-11-30T10:05:00.000Z
  - id: q-why
    round: 2
    question: Why does it matter?
`

describe('git-prd-questions-file', () => {
  it('returns nothing when the questions directory is missing', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'sf-git-prd-questions-'))
    temporaryDirectories.push(directory)

    expect(await readGitPrdQuestionsFiles(directory)).toStrictEqual([])
  })

  it('reads stage question files sorted in planning workflow order', async () => {
    const directory = await createEpicDirectory()
    await writeFile(
      join(directory, 'questions', 'problem-definition.yml'),
      PROBLEM_DEFINITION_QUESTIONS,
    )
    await writeFile(
      join(directory, 'questions', 'prd.yml'),
      'epicSlug: epic-a\nstage: prd\nupdatedAt: 2026-11-30T10:00:00.000Z\nquestions: []\n',
    )
    await writeFile(join(directory, 'questions', 'notes.txt'), 'not questions')
    await writeFile(join(directory, 'questions', 'handover.yml'), 'not a stage file')
    await mkdir(join(directory, 'questions', 'nested'))

    const questions = await readGitPrdQuestionsFiles(directory)

    expect(questions.map((entry) => entry.stage)).toStrictEqual(['problem-definition', 'prd'])
  })

  it('reads the answer under a question', async () => {
    const directory = await createEpicDirectory()
    await writeFile(
      join(directory, 'questions', 'problem-definition.yml'),
      PROBLEM_DEFINITION_QUESTIONS,
    )

    const questions = await readGitPrdQuestionsFiles(directory)

    expect(questions[0]?.questions[0]?.answer).toBe('Maintainers.')
    expect(questions[0]?.questions[1]?.answer).toBeUndefined()
  })

  it('refuses a questions file that is not YAML', async () => {
    const directory = await createEpicDirectory()
    await writeFile(join(directory, 'questions', 'problem-definition.yml'), 'questions: [')

    await expect(readGitPrdQuestionsFiles(directory)).rejects.toBeInstanceOf(GitPrdFileContentError)
  })

  it('refuses a questions file that breaks the contract', async () => {
    const directory = await createEpicDirectory()
    await writeFile(
      join(directory, 'questions', 'problem-definition.yml'),
      'epicSlug: epic-a\nstage: not-a-stage\nupdatedAt: 2026-11-30T10:00:00.000Z\nquestions: []\n',
    )

    await expect(readGitPrdQuestionsFiles(directory)).rejects.toBeInstanceOf(GitPrdFileContentError)
  })

  it('refuses a questions file named after a stage it does not hold', async () => {
    const directory = await createEpicDirectory()
    await writeFile(
      join(directory, 'questions', 'problem-definition.yml'),
      PROBLEM_DEFINITION_QUESTIONS,
    )
    await writeFile(join(directory, 'questions', 'prd.yml'), PROBLEM_DEFINITION_QUESTIONS)

    await expect(readGitPrdQuestionsFiles(directory)).rejects.toBeInstanceOf(GitPrdFileContentError)
  })

  it('round-trips per-stage question files intact across writes', async () => {
    const directory = await createEpicDirectory()
    const questions = [
      {
        epicSlug: 'epic-a',
        stage: 'problem-definition' as const,
        updatedAt: '2026-11-30T10:00:00.000Z',
        questions: [
          { id: 'q-who', round: 1, question: 'Who has the problem?', why: 'It sets the scope.' },
          { id: 'q-why', round: 2, question: 'Why does it matter?', answer: 'It costs a day.' },
        ],
      },
    ]

    await saveQuestions(directory, questions)

    const written = await readFile(join(directory, 'questions', 'problem-definition.yml'), 'utf8')
    expect(written).toContain('q-who')
    expect(await readGitPrdQuestionsFiles(directory)).toStrictEqual(questions)
  })

  it('round-trips optional firstAttempt guidance alongside questions', async () => {
    const directory = await createEpicDirectory()
    const questions = [
      {
        epicSlug: 'epic-a',
        stage: 'solution-exploration' as const,
        updatedAt: '2026-11-30T10:00:00.000Z',
        firstAttempt: {
          title: 'Three options I would try, from “Nobody can see the flow”',
          lines: ['Show it where the person looks.', 'Say it once, when it changes.'],
        },
        questions: [{ id: 'q-options', round: 1, question: 'Which of these three is closest?' }],
      },
    ]

    await saveQuestions(directory, questions)

    const written = await readFile(join(directory, 'questions', 'solution-exploration.yml'), 'utf8')
    expect(written).toContain('firstAttempt')
    expect(await readGitPrdQuestionsFiles(directory)).toStrictEqual(questions)
  })

  it('removes the questions files of the stages that no longer have questions', async () => {
    const directory = await createEpicDirectory()
    await writeFile(
      join(directory, 'questions', 'problem-definition.yml'),
      PROBLEM_DEFINITION_QUESTIONS,
    )
    await writeFile(
      join(directory, 'questions', 'prd.yml'),
      'epicSlug: epic-a\nstage: prd\nupdatedAt: 2026-11-30T10:00:00.000Z\nquestions: []\n',
    )
    await writeFile(join(directory, 'questions', 'notes.txt'), 'not questions')
    await writeFile(join(directory, 'questions', 'handover.yml'), 'not a stage file')
    const keptQuestions = [
      {
        epicSlug: 'epic-a',
        stage: 'prd' as const,
        updatedAt: '2026-11-30T10:00:00.000Z',
        questions: [],
      },
    ]

    await saveQuestions(directory, keptQuestions)

    expect(await readGitPrdQuestionsFiles(directory)).toStrictEqual(keptQuestions)
    expect(await readFile(join(directory, 'questions', 'handover.yml'), 'utf8')).toBe(
      'not a stage file',
    )
  })
})
