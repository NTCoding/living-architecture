import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FilesystemRemovalError } from '../../../../infra/external-clients/node-fs/node-fs-client'
import { GitPrdFileContentError } from './git-prd-file-content-error'
import {
  readGitPrdQuestionsFiles,
  removeGitPrdQuestionsFilesExceptStages,
  writeGitPrdQuestionsFiles,
} from './git-prd-questions-file'

const temporaryDirectories: string[] = []

async function createEpicDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'sf-git-prd-questions-'))
  temporaryDirectories.push(directory)
  await mkdir(join(directory, 'questions'), { recursive: true })
  return directory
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

    await writeGitPrdQuestionsFiles(directory, questions)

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

    await writeGitPrdQuestionsFiles(directory, questions)

    const written = await readFile(join(directory, 'questions', 'solution-exploration.yml'), 'utf8')
    expect(written).toContain('firstAttempt')
    expect(await readGitPrdQuestionsFiles(directory)).toStrictEqual(questions)
  })

  it('deletes question files for stages omitted from keptStages leaving listed stages intact', async () => {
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
    const reportFileRemovalFailure = vi.fn()

    await removeGitPrdQuestionsFilesExceptStages({
      directoryPath: directory,
      keptStages: ['prd'],
      reportFileRemovalFailure,
    })

    expect(await readGitPrdQuestionsFiles(directory)).toStrictEqual([
      {
        epicSlug: 'epic-a',
        stage: 'prd',
        updatedAt: '2026-11-30T10:00:00.000Z',
        questions: [],
      },
    ])
    expect(await readFile(join(directory, 'questions', 'handover.yml'), 'utf8')).toBe(
      'not a stage file',
    )
    expect(reportFileRemovalFailure).not.toHaveBeenCalled()
  })

  it('treats a questions directory with nothing left to remove as already done', async () => {
    const directory = await createEpicDirectory()

    await removeGitPrdQuestionsFilesExceptStages({
      directoryPath: directory,
      keptStages: [],
      reportFileRemovalFailure: () => undefined,
    })

    expect(await readGitPrdQuestionsFiles(directory)).toStrictEqual([])
  })

  it('reports a questions file the filesystem refused to remove', async () => {
    const directory = await createEpicDirectory()
    await writeFile(
      join(directory, 'questions', 'problem-definition.yml'),
      PROBLEM_DEFINITION_QUESTIONS,
    )
    await chmod(join(directory, 'questions'), 0o500)
    const reportFileRemovalFailure = vi.fn()

    try {
      await removeGitPrdQuestionsFilesExceptStages({
        directoryPath: directory,
        keptStages: [],
        reportFileRemovalFailure,
      })
    } finally {
      await chmod(join(directory, 'questions'), 0o700)
    }

    expect(reportFileRemovalFailure).toHaveBeenCalledWith(
      expect.objectContaining<Partial<FilesystemRemovalError>>({
        filePath: join(directory, 'questions', 'problem-definition.yml'),
      }),
    )
  })
})
