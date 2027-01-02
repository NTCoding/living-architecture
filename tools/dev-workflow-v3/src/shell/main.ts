#!/usr/bin/env node
import './configure-mastra-runtime'
import { mkdirSync } from 'node:fs'
import { Command } from 'commander'
import { ContinueRun } from '@living-architecture/dev-workflow-v3-use-cases/commands/continue-run'
import { FollowRun } from '@living-architecture/dev-workflow-v3-use-cases/commands/follow-run'
import type { RunWait } from '@living-architecture/dev-workflow-v3-use-cases/commands/follow-run'
import { StartRun } from '@living-architecture/dev-workflow-v3-use-cases/commands/start-run'
import { ListModels } from '@living-architecture/dev-workflow-v3-use-cases/queries/list-models'
import { ListReviewThreads } from '@living-architecture/dev-workflow-v3-use-cases/queries/list-review-threads'
import { ListRuns } from '@living-architecture/dev-workflow-v3-use-cases/queries/list-runs'
import { ReadPlan } from '@living-architecture/dev-workflow-v3-use-cases/queries/read-plan'
import { UsableModelsLoader } from '@living-architecture/dev-workflow-v3-use-cases/data-access/models/usable-models-loader'
import { OpenReviewThreadsLoader } from '@living-architecture/dev-workflow-v3-use-cases/data-access/review-threads/open-review-threads-loader'
import { RunsLoader } from '@living-architecture/dev-workflow-v3-use-cases/data-access/runs/runs-loader'
import { WrittenPlanLoader } from '@living-architecture/dev-workflow-v3-use-cases/data-access/runs/written-plan-loader'
import {
  listMastraRuns,
  readMastraRunSteps,
  restartMastraRun,
  resumeMastraRun,
  startMastraRun,
} from '@living-architecture/dev-workflow-v3-use-cases/external-clients/mastra/mastra-run'
import { createAddressFeedbackCommand } from '../features/implementation/entrypoint/address-feedback/entrypoint'
import { parseTypedReply } from '../features/implementation/entrypoint/ask-person/parse-typed-reply'
import { createChatCommand } from '../features/implementation/entrypoint/chat/entrypoint'
import { createListReviewThreadsCommand } from '../features/implementation/entrypoint/list-review-threads/entrypoint'
import { formatReviewThreads } from '../features/implementation/entrypoint/list-review-threads/format-review-threads'
import { createModelsCommand } from '../features/implementation/entrypoint/models/entrypoint'
import { formatModels } from '../features/implementation/entrypoint/models/format-models'
import { createReadImplementersPlanCommand } from '../features/implementation/entrypoint/read-implementers-plan/entrypoint'
import { formatPlan } from '../features/implementation/entrypoint/read-implementers-plan/format-plan'
import { createResumeCommand } from '../features/implementation/entrypoint/resume/entrypoint'
import { parseReplyOptions } from '../features/implementation/entrypoint/resume/parse-reply-options'
import { createReviewPullRequestCommand } from '../features/implementation/entrypoint/review-pull-request/entrypoint'
import { createRunsCommand } from '../features/implementation/entrypoint/runs/entrypoint'
import { formatRuns } from '../features/implementation/entrypoint/runs/format-runs'
import { createStartImplementationCommand } from '../features/implementation/entrypoint/start-implementation/entrypoint'
import { createStatusCommand } from '../features/implementation/entrypoint/status/entrypoint'
import { formatWaitingRuns } from '../features/implementation/entrypoint/status/format-waiting-runs'
import { formatFollowedRun } from '../infra/cli/presentation/followed-run'
import { formatRunBegin } from '../infra/cli/presentation/run-begin'
import { formatPrompt, formatWait } from '../infra/cli/presentation/run-wait'
import { formatProgress } from '../infra/cli/presentation/step-progress'
import { formatFailure } from '../infra/cli/presentation/failure'
import { writeTextOutput } from '../infra/cli/presentation/write-text-output'
import { isLockTaken, runExclusively } from '../infra/external-clients/process/run-exclusively'
import { runProcess } from '../infra/external-clients/process/run-process'
import { watchWhile } from '../infra/external-clients/process/watch-while'
import { askInTerminal } from '../infra/external-clients/terminal/ask-in-terminal'
import { notifyOnDesktop } from '../infra/external-clients/terminal/notify-on-desktop'
import { buildFactory } from './build-factory'

const LOOK_AT_THE_PROGRESS_EVERY_MS = 3_000

type Factory = Awaited<ReturnType<typeof buildFactory>>

type FollowedRun = Parameters<ConstructorParameters<typeof FollowRun>[0]['start']>[0]

/**
 * @riviere-role main
 */
export async function main(argv: readonly string[]): Promise<void> {
  const workingDirectory = process.cwd()
  loadLocalEnvironment(workingDirectory)
  mkdirSync(`${workingDirectory}/.factory`, { recursive: true })
  try {
    await runCommandLine(await buildFactory(workingDirectory), argv)
  } catch (error) {
    writeTextOutput(formatFailure(error instanceof Error ? error.message : String(error), null))
  }
}

/** Flushes the spans at the end, because a short process would exit while they are in its memory. */
async function runCommandLine(factory: Factory, argv: readonly string[]): Promise<void> {
  try {
    await createCommandLine(factory).parseAsync(['node', 'factory', ...argv])
  } finally {
    await factory.mastra.observability.flush()
  }
}

function createCommandLine(factory: Factory): Command {
  const canType = process.stdin.isTTY && process.stdout.isTTY
  const askPerson = canType ? askPersonHere : null
  const follow = new FollowRun({
    start: async (run, input) =>
      await showingProgress(factory, run, async () => {
        return await startMastraRun(factory.runnable[run.workflow], { runId: run.runId, input })
      }),
    resume: async (run, resumeData) =>
      await showingProgress(factory, run, async () => {
        return await resumeMastraRun(factory.runnable[run.workflow], {
          runId: run.runId,
          resumeData,
        })
      }),
    restart: async (run) =>
      await showingProgress(factory, run, async () => {
        return await restartMastraRun(factory.runnable[run.workflow], { runId: run.runId })
      }),
    readHeadBranch: factory.readHeadBranch,
    workAloneOnBranch: async (subject, work) =>
      await runExclusively(
        {
          path: `${factory.locksDirectory}/branch-${encodeURIComponent(subject)}.lock`,
          whenTaken: `Another factory command already changes the branch for ${subject}.`,
        },
        work,
      ),
    announce: (runId, begin) => {
      writeTextOutput(formatRunBegin(runId, begin, { processId: process.pid, now: new Date() }))
    },
    notifyPerson: async (runId) =>
      await notifyOnDesktop(
        { title: 'Software factory', text: `The run ${runId} needs your reply.` },
        runProcess,
      ),
    askPerson,
    useObserverModel: factory.setObservationalMemoryModel,
  })
  const followRun: ConstructorParameters<typeof StartRun>[1] = async (input) =>
    await follow.execute(input)
  const saved = async () => await savedRuns(factory)
  const lockOf = (number: number) => `${factory.locksDirectory}/${String(number)}.lock`
  const workAlone: ConstructorParameters<typeof StartRun>[3] = async (number, work) =>
    await runExclusively(
      {
        path: lockOf(number),
        whenTaken: `Another factory command already works on ${String(number)}.`,
      },
      work,
    )
  const startRun = new StartRun(
    async () => (await saved()).map((run) => run.runId),
    followRun,
    factory.worktreesDirectory,
    workAlone,
  )
  const continueRun = new ContinueRun(saved, askPerson, followRun, workAlone)
  const listRuns = new ListRuns(
    new RunsLoader(Object.values(factory.runnable), (number) => isLockTaken(lockOf(number))),
  )
  const readPlan = new ReadPlan(new WrittenPlanLoader(factory.runnable['start-implementation']))
  const listModels = new ListModels(new UsableModelsLoader())
  const listReviewThreads = new ListReviewThreads(
    new OpenReviewThreadsLoader(runProcess, process.cwd()),
  )

  return new Command()
    .name('factory')
    .addCommand(createStartImplementationCommand({ startRun, formatFollowedRun, writeTextOutput }))
    .addCommand(
      createResumeCommand({ continueRun, parseReplyOptions, formatFollowedRun, writeTextOutput }),
    )
    .addCommand(createChatCommand({ continueRun, formatFollowedRun, writeTextOutput }))
    .addCommand(createStatusCommand({ listRuns, formatWaitingRuns, writeTextOutput }))
    .addCommand(createModelsCommand({ listModels, formatModels, writeTextOutput }))
    .addCommand(createRunsCommand({ listRuns, formatRuns, writeTextOutput }))
    .addCommand(createReadImplementersPlanCommand({ readPlan, formatPlan, writeTextOutput }))
    .addCommand(createReviewPullRequestCommand({ startRun, formatFollowedRun, writeTextOutput }))
    .addCommand(createAddressFeedbackCommand({ startRun, formatFollowedRun, writeTextOutput }))
    .addCommand(
      createListReviewThreadsCommand({ listReviewThreads, formatReviewThreads, writeTextOutput }),
    )
}

async function askPersonHere(wait: RunWait): ReturnType<ContinueRunAsks> {
  process.stdout.write(formatWait(wait))
  return parseTypedReply(
    await askInTerminal(formatPrompt(wait), { input: process.stdin, output: process.stdout }),
    wait.replies,
  )
}

type ContinueRunAsks = NonNullable<ConstructorParameters<typeof ContinueRun>[1]>

async function savedRuns(factory: Factory) {
  const { runnable } = factory
  const read = async (workflow: keyof typeof runnable) =>
    (await listMastraRuns(runnable[workflow])).map((run) => ({
      workflow,
      runId: run.runId,
      status: run.status,
      input: run.input,
      waitsFor: run.suspendPayload,
    }))
  return [
    ...(await read('start-implementation')),
    ...(await read('review-pull-request')),
    ...(await read('address-pull-request-feedback')),
  ]
}

async function showingProgress<Result>(
  factory: Factory,
  run: FollowedRun,
  work: () => Promise<Result>,
): Promise<Result> {
  return await watchWhile(work, {
    read: async () => ({
      at: Date.now(),
      groups: [
        ...(await Promise.all(
          run.reviewCycleRunIds.map(async (id, index) => ({
            title: `Review cycle ${String(index + 1)}`,
            steps: await readMastraRunSteps(factory.reviewCycle, id),
          })),
        )),
        {
          title: null,
          steps: await readMastraRunSteps(factory.runnable[run.workflow], run.runId),
        },
      ],
    }),
    show: (before, now) => {
      for (const line of formatProgress(before, now)) process.stdout.write(`${line}\n`)
    },
    everyMs: LOOK_AT_THE_PROGRESS_EVERY_MS,
  })
}

function loadLocalEnvironment(workingDirectory: string): void {
  try {
    process.loadEnvFile(`${workingDirectory}/.env`)
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
}

if (
  process.argv[1]?.endsWith('main.js') === true ||
  process.argv[1]?.endsWith('main.ts') === true
) {
  void main(process.argv.slice(2))
}
