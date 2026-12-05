import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { factoryFullPlanOf } from './factory-full-plan'
import {
  UnusablePlanningDirectory,
  planningDirectoryFaultOf,
  requireReadablePlanningDirectoryOf,
} from './planning-directory'
import { SANDBOX_ARTIFACTS_DIRECTORY } from './seed-sandbox'

const SCRIPTED_REAL_GITHUB_RUN: readonly string[] = ['--agent=pi', '--data=real', '--issues=github']
const SCRIPTED_SANDBOX_JSON_RUN: readonly string[] = [
  '--agent=pi',
  '--data=sandbox',
  '--issues=json',
]

function temporaryDirectory(): string {
  return mkdtempSync(path.join(tmpdir(), 'factory-planning-directory-'))
}

describe('planningDirectoryFaultOf', () => {
  it('names a missing directory as missing', () => {
    const missing = path.join(temporaryDirectory(), 'no-such-planning-directory')

    expect(planningDirectoryFaultOf(missing)).toBe('missing')
  })

  it('names a file where the directory should be as not a directory', () => {
    const file = path.join(temporaryDirectory(), 'planning.md')
    writeFileSync(file, '')

    expect(planningDirectoryFaultOf(file)).toBe('not a directory')
  })

  it('accepts a directory that holds no epic yet', () => {
    expect(planningDirectoryFaultOf(temporaryDirectory())).toBeUndefined()
  })
})

describe('requireReadablePlanningDirectoryOf', () => {
  it('throws UnusablePlanningDirectory when the real planning directory is not there', () => {
    const missing = path.join(temporaryDirectory(), 'no-such-planning-directory')
    const plan = factoryFullPlanOf({
      argv: [...SCRIPTED_REAL_GITHUB_RUN, '--artifacts-dir', missing],
    })

    expect(() => {
      requireReadablePlanningDirectoryOf(plan)
    }).toThrow(new UnusablePlanningDirectory(missing, 'missing'))
  })

  it('throws UnusablePlanningDirectory when a file sits where the planning directory should be', () => {
    const file = path.join(temporaryDirectory(), 'planning.md')
    writeFileSync(file, '')
    const plan = factoryFullPlanOf({ argv: [...SCRIPTED_REAL_GITHUB_RUN, '--artifacts-dir', file] })

    expect(() => {
      requireReadablePlanningDirectoryOf(plan)
    }).toThrow(new UnusablePlanningDirectory(file, 'not a directory'))
  })

  it('accepts the real planning directory when it exists and holds no epic yet', () => {
    const empty = temporaryDirectory()
    const plan = factoryFullPlanOf({
      argv: [...SCRIPTED_REAL_GITHUB_RUN, '--artifacts-dir', empty],
    })

    expect(() => {
      requireReadablePlanningDirectoryOf(plan)
    }).not.toThrow()
  })

  it('accepts the sandbox a run seeds for itself', () => {
    const plan = factoryFullPlanOf({ argv: SCRIPTED_SANDBOX_JSON_RUN })

    expect(plan.artifactsDirectory).toBe(SANDBOX_ARTIFACTS_DIRECTORY)
    expect(() => {
      requireReadablePlanningDirectoryOf(plan)
    }).not.toThrow()
  })
})

describe('UnusablePlanningDirectory', () => {
  it('says what is wrong with a missing directory in one sentence', () => {
    const message = new UnusablePlanningDirectory('/rehearsal/PRDs', 'missing').message

    expect(message).toBe(
      'The planning directory /rehearsal/PRDs is not there, so point --artifacts-dir at the folder that holds the epics.',
    )
  })

  it('says what is wrong with a file in place of a directory in one sentence', () => {
    const message = new UnusablePlanningDirectory('/rehearsal/PRDs', 'not a directory').message

    expect(message).toBe(
      'The planning directory /rehearsal/PRDs is a file, not a folder, so point --artifacts-dir at the folder that holds the epics.',
    )
  })
})
