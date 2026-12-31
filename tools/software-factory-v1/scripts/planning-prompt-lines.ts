import type { PlanningPath } from './planning-paths'
import type { ApprovedArtefact } from './stage-writing'

/** @riviere-role main */
export function artefactLines(artefact: ApprovedArtefact): readonly string[] {
  return [`### ${artefact.documentType}`, '', artefact.markdown, '']
}

/** @riviere-role main */
export function planningPathLines(paths: readonly PlanningPath[]): readonly string[] {
  if (paths.length === 0) {
    return []
  }
  return [
    'The paths the instruction mentions by name, in this repository:',
    '',
    ...paths.map((known) => `- \`${known.name}\`: ${known.path}`),
    '',
  ]
}
