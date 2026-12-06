import { existsSync, statSync } from 'node:fs'
import type { FactoryFullPlan } from './factory-full-plan'

const ARTIFACTS_DIRECTORY_FLAG = '--artifacts-dir'

/**
 * @riviere-role main
 * The two ways a planning directory a run was handed is one no person could open: it is not there
 * at all, or a file sits where the folder should be.
 */
export type PlanningDirectoryFault = 'missing' | 'not a directory'

/**
 * The folder a run reads and writes is the one it was handed. A run pointed at nothing would start a
 * server and an agent for a folder no person can open, so the refusal is one sentence and it names
 * the flag to point somewhere else.
 * @riviere-role cli-error
 */
export class UnusablePlanningDirectory extends Error {
  constructor(reported: string, fault: PlanningDirectoryFault) {
    super(
      `The planning directory ${reported} ${faultWords[fault]}, so point ${ARTIFACTS_DIRECTORY_FLAG} at the folder that holds the epics.`,
    )
    this.name = 'UnusablePlanningDirectory'
  }
}

const faultWords: Readonly<Record<PlanningDirectoryFault, string>> = {
  missing: 'is not there',
  'not a directory': 'is a file, not a folder',
}

/**
 * Whether the folder a run was pointed at is one it can read and write. A folder that exists is
 * accepted whether or not it holds an epic yet, because the first epic is created from the page.
 * @riviere-role main
 */
export function planningDirectoryFaultOf(
  artifactsDirectory: string,
): PlanningDirectoryFault | undefined {
  if (!existsSync(artifactsDirectory)) {
    return 'missing'
  }
  if (!statSync(artifactsDirectory).isDirectory()) {
    return 'not a directory'
  }
  return undefined
}

/**
 * Refuses a run whose planning directory it could not read, before it builds, launches or seeds
 * anything. A sandbox run is exempt: the sandbox is a directory the run itself seeds.
 * @riviere-role main
 */
export function requireReadablePlanningDirectoryOf(plan: FactoryFullPlan): void {
  switch (plan.data) {
    case 'sandbox':
      return
    case 'real': {
      const fault = planningDirectoryFaultOf(plan.artifactsDirectory)
      if (fault !== undefined) {
        throw new UnusablePlanningDirectory(plan.artifactsDirectory, fault)
      }
    }
  }
}
