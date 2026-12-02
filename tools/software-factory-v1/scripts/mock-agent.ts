import path from 'node:path'
import { PlanningProgress } from '@software-factory/planning-domain-model'
import type {
  PlanningQuestion,
  PlanningStage,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import {
  EpicListLoader,
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  ListEpics,
  WritePlanningDocument,
} from '@software-factory/planning-use-cases'
import {
  GitFilesystemPlanningStorageClient,
  writeGitPrdQuestionsFiles,
} from '@software-factory/planning-use-cases/node'
import { SANDBOX_ARTIFACTS_DIRECTORY } from './seed-sandbox'

const POLL_INTERVAL_MS = 600

const OPENING_QUESTIONS: Readonly<Partial<Record<PlanningStage, readonly PlanningQuestion[]>>> = {
  'problem-definition': [
    {
      id: 'q-who',
      question: 'Who has this problem, and what do they do today instead?',
      why: 'The answer decides whether the problem is real, and for whom.',
    },
    {
      id: 'q-what',
      question: 'What exactly goes wrong, in the words of the person it happens to?',
      why: 'The draft has to name the problem the way the person feels it.',
    },
    {
      id: 'q-when',
      question: 'When does it happen, and how often?',
      why: 'A problem that happens twice a year is not worth a project.',
    },
  ],
  'solution-exploration': [
    {
      id: 'q-options',
      question: 'Which options are on the table, and what makes each one different?',
      why: 'The draft compares the options, so it needs the options first.',
    },
    {
      id: 'q-risks',
      question: 'Which of the four product risks worries you most?',
      why: 'The answer decides which option the draft recommends.',
    },
  ],
  prd: [
    {
      id: 'q-outcome',
      question: 'What outcome do you want a person to be able to name when this is done?',
      why: 'The PRD is judged against that outcome.',
    },
    {
      id: 'q-scope',
      question: 'What is deliberately not in this?',
      why: 'The draft states what it leaves out, so nothing gets assumed.',
    },
  ],
  architecture: [
    {
      id: 'q-boundary',
      question: 'Which existing boundary does this have to stay inside?',
      why: 'The architecture draft names the subdomain and its ports from the answer.',
    },
    {
      id: 'q-failure',
      question: 'When this fails, what should the person see?',
      why: 'Every failure path in the draft starts from that answer.',
    },
  ],
  dogfooding: [
    {
      id: 'q-first',
      question: 'Which part do you want to use yourself first?',
      why: 'Dogfooding is written as the order you will use it in.',
    },
  ],
  'delivery-planning': [
    {
      id: 'q-milestones',
      question: 'How many milestones do you want, and what does each one finish?',
      why: 'The delivery plan is a set of milestones with one outcome each.',
    },
    {
      id: 'q-acceptance',
      question: 'What has to be true for a deliverable to count as done?',
      why: 'The draft writes that as the acceptance criteria of every deliverable.',
    },
  ],
}

function draftMarkdown(input: {
  readonly title: string
  readonly questions: readonly PlanningQuestion[]
}): string {
  const sections = input.questions.flatMap((question) =>
    question.answer === undefined ? [] : [`## ${question.question}\n\n${question.answer}\n`],
  )
  return `# ${input.title}\n\n${sections.join('\n')}`
}

function isAnsweredEverywhere(stageQuestions: PlanningStageQuestions): boolean {
  return stageQuestions.questions.every((question) => question.answer !== undefined)
}

interface MockAgentDependencies {
  readonly artifactsDirectory: string
  readonly nowIso: string
  readonly writeDocument: WritePlanningDocument
  readonly getEpicWorkspace: GetEpicWorkspace
}

async function nextMoveFor(
  epicSlug: string,
  deps: MockAgentDependencies,
): Promise<string | undefined> {
  const workspace = await deps.getEpicWorkspace.execute({ epicSlug })
  const stage = workspace.epic.stage
  const docType = PlanningProgress.fromSnapshots({
    stage,
    documents: workspace.documents,
    questions: workspace.questions,
  }).documentType()
  const openingQuestions = OPENING_QUESTIONS[stage]
  if (docType === undefined || openingQuestions === undefined) {
    return undefined
  }
  const document = workspace.documents.find((candidate) => candidate.docType === docType)
  if (document === undefined) {
    return undefined
  }
  const stageQuestions = workspace.questions.find((candidate) => candidate.stage === stage)
  if (document.status !== 'missing') {
    return undefined
  }
  if (stageQuestions === undefined) {
    await writeGitPrdQuestionsFiles(path.join(deps.artifactsDirectory, epicSlug), [
      { epicSlug, stage, updatedAt: deps.nowIso, questions: openingQuestions },
    ])
    return `asked ${stage} of ${epicSlug}`
  }
  if (!isAnsweredEverywhere(stageQuestions)) {
    return undefined
  }
  await deps.writeDocument.execute({
    epicSlug,
    docType,
    markdown: draftMarkdown({ title: workspace.epic.title, questions: stageQuestions.questions }),
    expectedRevision: document.revision,
    status: 'draft',
    nowIso: deps.nowIso,
  })
  return `drafted ${stage} of ${epicSlug}`
}

/**
 * One pass of the mock agent. The sandbox has no agent of its own, so this stands in for it the
 * way the fixture issue tracker stands in for GitHub: it asks the stage's opening questions, and
 * writes the stage's draft once the round is answered.
 */
export async function runMockAgentOnce(input: {
  readonly artifactsDirectory: string
  readonly nowIso: string
}): Promise<readonly string[]> {
  const storage = new GitFilesystemPlanningStorageClient({
    artifactsDirectory: input.artifactsDirectory,
  })
  const deps: MockAgentDependencies = {
    artifactsDirectory: input.artifactsDirectory,
    nowIso: input.nowIso,
    writeDocument: new WritePlanningDocument(new EpicRepository(storage)),
    getEpicWorkspace: new GetEpicWorkspace(new EpicWorkspaceLoader(storage)),
  }
  const activeEpics = await new ListEpics(new EpicListLoader(storage)).execute({
    archiveState: 'active',
  })
  const moves = await Promise.all(activeEpics.epics.map((epic) => nextMoveFor(epic.slug, deps)))
  return moves.filter((move): move is string => move !== undefined)
}

export function startMockAgent(artifactsDirectory: string): void {
  const tick = (): void => {
    void runMockAgentOnce({ artifactsDirectory, nowIso: new Date().toISOString() })
      .then((moves) => moves.forEach((move) => console.log(`[mock agent] ${move}`)))
      .catch((error: unknown) => console.error('[mock agent] failed', error))
      .finally(() => {
        setTimeout(tick, POLL_INTERVAL_MS)
      })
  }
  tick()
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startMockAgent(path.resolve(process.cwd(), SANDBOX_ARTIFACTS_DIRECTORY))
  console.log('[mock agent] watching', SANDBOX_ARTIFACTS_DIRECTORY)
}
