import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { PlanningStageQuestions } from '@software-factory/planning-published-language'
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

const PRD_WITHOUT_QUESTIONS: PlanningStageQuestions = {
  epicSlug: 'epic-a',
  stage: 'prd',
  updatedAt: '2026-11-30T10:00:00.000Z',
  questions: [],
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

describe('gitPrdQuestionsFileChanges', () => {
  it('writes the questions of a stage to the file called after the stage', async () => {
    const directory = await createEpicDirectory()

    await saveQuestions(directory, [ANSWERED_PROBLEM_DEFINITION])

    expect(
      await readFile(join(directory, 'questions', 'problem-definition.yml'), 'utf8'),
    ).toContain('q-who')
  })

  it('writes questions that are read back unchanged', async () => {
    const directory = await createEpicDirectory()

    await saveQuestions(directory, [ANSWERED_PROBLEM_DEFINITION])

    expect(await readGitPrdQuestionsFiles(directory)).toStrictEqual([ANSWERED_PROBLEM_DEFINITION])
  })

  it('writes the first attempt of the agent to the file of the stage', async () => {
    const directory = await createEpicDirectory()

    await saveQuestions(directory, [SOLUTION_EXPLORATION_WITH_A_FIRST_ATTEMPT])

    expect(
      await readFile(join(directory, 'questions', 'solution-exploration.yml'), 'utf8'),
    ).toContain('firstAttempt')
  })

  it('writes a first attempt that is read back unchanged', async () => {
    const directory = await createEpicDirectory()

    await saveQuestions(directory, [SOLUTION_EXPLORATION_WITH_A_FIRST_ATTEMPT])

    expect(await readGitPrdQuestionsFiles(directory)).toStrictEqual([
      SOLUTION_EXPLORATION_WITH_A_FIRST_ATTEMPT,
    ])
  })

  it('removes the questions files of the stages that no longer have questions', async () => {
    const directory = await createDirectoryWithTwoStagesAndAHandover()

    await saveQuestions(directory, [PRD_WITHOUT_QUESTIONS])

    expect(await readGitPrdQuestionsFiles(directory)).toStrictEqual([PRD_WITHOUT_QUESTIONS])
  })

  it('keeps a file that is not called after a stage', async () => {
    const directory = await createDirectoryWithTwoStagesAndAHandover()

    await saveQuestions(directory, [PRD_WITHOUT_QUESTIONS])

    expect(await readFile(join(directory, 'questions', 'handover.yml'), 'utf8')).toBe(
      'not a stage file',
    )
  })

  it('returns no change for an epic without questions and without questions files', async () => {
    const directory = await createEpicDirectory()

    expect(await gitPrdQuestionsFileChanges(directory, [])).toStrictEqual([])
  })
})
