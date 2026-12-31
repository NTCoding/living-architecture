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
  it('returns missing for a directory that does not exist', () => {
    const missing = path.join(temporaryDirectory(), 'no-such-planning-directory')

    expect(planningDirectoryFaultOf(missing)).toBe('missing')
  })

  it('returns not a directory for a file', () => {
    const file = path.join(temporaryDirectory(), 'planning.md')
    writeFileSync(file, '')

    expect(planningDirectoryFaultOf(file)).toBe('not a directory')
  })

  it('returns undefined for a directory without epics', () => {
    expect(planningDirectoryFaultOf(temporaryDirectory())).toBeUndefined()
  })
})

describe('requireReadablePlanningDirectoryOf', () => {
  it('throws UnusablePlanningDirectory when the directory does not exist', () => {
    const missing = path.join(temporaryDirectory(), 'no-such-planning-directory')
    const plan = factoryFullPlanOf({
      argv: [...SCRIPTED_REAL_GITHUB_RUN, '--artifacts-dir', missing],
    })

    expect(() => {
      requireReadablePlanningDirectoryOf(plan)
    }).toThrow(new UnusablePlanningDirectory(missing, 'missing'))
  })

  it('throws UnusablePlanningDirectory when the directory is a file', () => {
    const file = path.join(temporaryDirectory(), 'planning.md')
    writeFileSync(file, '')
    const plan = factoryFullPlanOf({ argv: [...SCRIPTED_REAL_GITHUB_RUN, '--artifacts-dir', file] })

    expect(() => {
      requireReadablePlanningDirectoryOf(plan)
    }).toThrow(new UnusablePlanningDirectory(file, 'not a directory'))
  })

  it('does not throw for a directory without epics', () => {
    const empty = temporaryDirectory()
    const plan = factoryFullPlanOf({
      argv: [...SCRIPTED_REAL_GITHUB_RUN, '--artifacts-dir', empty],
    })

    expect(() => {
      requireReadablePlanningDirectoryOf(plan)
    }).not.toThrow()
  })

  it('does not throw for a run that seeds its own sandbox', () => {
    const plan = factoryFullPlanOf({ argv: SCRIPTED_SANDBOX_JSON_RUN })

    expect(() => {
      requireReadablePlanningDirectoryOf(plan)
    }).not.toThrow()
  })
})

describe('UnusablePlanningDirectory', () => {
  it('states that a missing directory is not there', () => {
    const message = new UnusablePlanningDirectory('/rehearsal/PRDs', 'missing').message

    expect(message).toBe(
      'The planning directory /rehearsal/PRDs is not there, so point --artifacts-dir at the folder that holds the epics.',
    )
  })

  it('states that a file is not a folder', () => {
    const message = new UnusablePlanningDirectory('/rehearsal/PRDs', 'not a directory').message

    expect(message).toBe(
      'The planning directory /rehearsal/PRDs is a file, not a folder, so point --artifacts-dir at the folder that holds the epics.',
    )
  })
})
