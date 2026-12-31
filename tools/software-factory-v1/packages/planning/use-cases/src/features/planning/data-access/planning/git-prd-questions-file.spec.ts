import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { PlanningStageQuestions } from '@software-factory/planning-published-language'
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

const ANSWERED_PROBLEM_DEFINITION: PlanningStageQuestions = {
  epicSlug: 'epic-a',
  stage: 'problem-definition',
  updatedAt: '2026-11-30T10:00:00.000Z',
  questions: [
    { id: 'q-who', round: 1, question: 'Who has the problem?', why: 'It sets the scope.' },
    { id: 'q-why', round: 2, question: 'Why does it matter?', answer: 'It costs a day.' },
  ],
}

const SOLUTION_EXPLORATION_WITH_A_FIRST_ATTEMPT: PlanningStageQuestions = {
  epicSlug: 'epic-a',
  stage: 'solution-exploration',
  updatedAt: '2026-11-30T10:00:00.000Z',
  firstAttempt: {
    title: 'Three options I would try, from “Nobody can see the flow”',
    lines: ['Show it where the person looks.', 'Say it once, when it changes.'],
  },
  questions: [{ id: 'q-options', round: 1, question: 'Which of these three is closest?' }],
}

async function createDirectoryWithTwoStagesAndAHandover(): Promise<string> {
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
  return directory
}

describe('readGitPrdQuestionsFiles', () => {
  it('returns no questions when the questions directory is missing', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'sf-git-prd-questions-'))
    temporaryDirectories.push(directory)

    expect(await readGitPrdQuestionsFiles(directory)).toStrictEqual([])
  })

  it('returns the questions of the stages in planning workflow order', async () => {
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

  it('returns an answer only for the question that is answered', async () => {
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

  it('refuses a questions file for a stage that is not a planning stage', async () => {
    const directory = await createEpicDirectory()
    await writeFile(
      join(directory, 'questions', 'problem-definition.yml'),
      'epicSlug: epic-a\nstage: not-a-stage\nupdatedAt: 2026-11-30T10:00:00.000Z\nquestions: []\n',
    )

    await expect(readGitPrdQuestionsFiles(directory)).rejects.toBeInstanceOf(GitPrdFileContentError)
  })

  it('refuses a questions file whose name is a different stage from its content', async () => {
    const directory = await createEpicDirectory()
    await writeFile(
      join(directory, 'questions', 'problem-definition.yml'),
      PROBLEM_DEFINITION_QUESTIONS,
    )
    await writeFile(join(directory, 'questions', 'prd.yml'), PROBLEM_DEFINITION_QUESTIONS)

    await expect(readGitPrdQuestionsFiles(directory)).rejects.toBeInstanceOf(GitPrdFileContentError)
  })
})

describe('writeGitPrdQuestionsFiles', () => {
  it('writes the questions of a stage to the file called after the stage', async () => {
    const directory = await createEpicDirectory()

    await writeGitPrdQuestionsFiles(directory, [ANSWERED_PROBLEM_DEFINITION])

    expect(
      await readFile(join(directory, 'questions', 'problem-definition.yml'), 'utf8'),
    ).toContain('q-who')
  })

  it('writes questions that are read back unchanged', async () => {
    const directory = await createEpicDirectory()

    await writeGitPrdQuestionsFiles(directory, [ANSWERED_PROBLEM_DEFINITION])

    expect(await readGitPrdQuestionsFiles(directory)).toStrictEqual([ANSWERED_PROBLEM_DEFINITION])
  })

  it('writes the first attempt of the agent to the file of the stage', async () => {
    const directory = await createEpicDirectory()

    await writeGitPrdQuestionsFiles(directory, [SOLUTION_EXPLORATION_WITH_A_FIRST_ATTEMPT])

    expect(
      await readFile(join(directory, 'questions', 'solution-exploration.yml'), 'utf8'),
    ).toContain('firstAttempt')
  })

  it('writes a first attempt that is read back unchanged', async () => {
    const directory = await createEpicDirectory()

    await writeGitPrdQuestionsFiles(directory, [SOLUTION_EXPLORATION_WITH_A_FIRST_ATTEMPT])

    expect(await readGitPrdQuestionsFiles(directory)).toStrictEqual([
      SOLUTION_EXPLORATION_WITH_A_FIRST_ATTEMPT,
    ])
  })
})

describe('removeGitPrdQuestionsFilesExceptStages', () => {
  it('removes the questions files of the stages it is not asked to keep', async () => {
    const directory = await createDirectoryWithTwoStagesAndAHandover()

    await removeGitPrdQuestionsFilesExceptStages({
      directoryPath: directory,
      keptStages: ['prd'],
      reportFileRemovalFailure: () => undefined,
    })

    expect(await readGitPrdQuestionsFiles(directory)).toStrictEqual([
      {
        epicSlug: 'epic-a',
        stage: 'prd',
        updatedAt: '2026-11-30T10:00:00.000Z',
        questions: [],
      },
    ])
  })

  it('keeps a file that is not called after a stage', async () => {
    const directory = await createDirectoryWithTwoStagesAndAHandover()

    await removeGitPrdQuestionsFilesExceptStages({
      directoryPath: directory,
      keptStages: ['prd'],
      reportFileRemovalFailure: () => undefined,
    })

    expect(await readFile(join(directory, 'questions', 'handover.yml'), 'utf8')).toBe(
      'not a stage file',
    )
  })

  it('reports no failure when every removal succeeds', async () => {
    const directory = await createDirectoryWithTwoStagesAndAHandover()
    const reportFileRemovalFailure = vi.fn()

    await removeGitPrdQuestionsFilesExceptStages({
      directoryPath: directory,
      keptStages: ['prd'],
      reportFileRemovalFailure,
    })

    expect(reportFileRemovalFailure).not.toHaveBeenCalled()
  })

  it('leaves an empty questions directory empty', async () => {
    const directory = await createEpicDirectory()

    await removeGitPrdQuestionsFilesExceptStages({
      directoryPath: directory,
      keptStages: [],
      reportFileRemovalFailure: () => undefined,
    })

    expect(await readGitPrdQuestionsFiles(directory)).toStrictEqual([])
  })

  it('reports the questions file that the filesystem refused to remove', async () => {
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
