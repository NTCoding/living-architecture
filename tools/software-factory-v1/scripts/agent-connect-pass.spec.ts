import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { UnreadableAgentAnswer } from './agent-answer'
import { agentConnectPassOf, isRefusal, UnreadableAgentConnectOption } from './agent-connect'
import {
  STAGE_DIRECTORY,
  answerPathPrintedIn,
  makeTempDir,
  recordingPresence,
  removeTempDirectories,
  runInDirectory,
  seedEpic,
} from './agent-connect-fixtures'
import { StageDraftIsTheAnswers } from './stage-draft-acceptance'

class UnplannedFailure extends Error {
  constructor() {
    super('December 5th came twice, and nothing was written for either of them.')
    this.name = 'UnplannedFailure'
  }
}

describe('isRefusal', () => {
  it('returns true for an option the bridge does not take', () => {
    expect(
      isRefusal(new UnreadableAgentConnectOption('"--once" is no option of the bridge.')),
    ).toBe(true)
  })

  it('returns true for an answer file that is not JSON', () => {
    expect(isRefusal(new UnreadableAgentAnswer('/planning/an-epic/.agent-answer.json'))).toBe(true)
  })

  it('returns true for a draft the stage refused', () => {
    expect(
      isRefusal(new StageDraftIsTheAnswers(STAGE_DIRECTORY, 'the answers, one per heading')),
    ).toBe(true)
  })

  it('returns false for an error that no rule of the bridge throws', () => {
    expect(isRefusal(new UnplannedFailure())).toBe(false)
  })
})

describe('agentConnectPassOf', () => {
  afterEach(() => {
    removeTempDirectories()
  })

  it('exits 1 with one sentence about an option the bridge does not take', async () => {
    const pass = await agentConnectPassOf({
      argv: ['--bogus'],
      environment: {},
      presence: recordingPresence(),
    })

    expect(pass).toStrictEqual({
      lines: [
        'The agent bridge takes "--artifacts-dir <path>", and this is not: "--bogus" is no option of the bridge.',
      ],
      exitCode: 1,
    })
  })

  it('exits 1 with one sentence about an answer file that is not JSON', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    writeFileSync(answerPath, '{"questions": [')

    const pass = await agentConnectPassOf({
      argv: ['--artifacts-dir', seeded.artifactsDirectory],
      environment: {},
      presence: recordingPresence(),
    })

    expect(pass).toStrictEqual({
      lines: [`The answer in ${answerPath} is not JSON, so nothing it answers can be written.`],
      exitCode: 1,
    })
  })

  it('throws the file system error when the planning directory is a file', async () => {
    const notADirectory = path.join(makeTempDir('sf-agent-not-a-directory-'), 'PRDs')
    writeFileSync(notADirectory, '')

    await expect(
      agentConnectPassOf({
        argv: ['--artifacts-dir', notADirectory],
        environment: {},
        presence: recordingPresence(),
      }),
    ).rejects.toThrow(/ENOTDIR|not a directory/u)
  })
})
