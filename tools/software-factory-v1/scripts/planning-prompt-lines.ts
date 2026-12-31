import type { PlanningPath } from './planning-paths'
import type { ApprovedArtefact } from './stage-writing'

/**
 * The approved documents, whole, each with its type and the path of its file. The tags show where a
 * document ends, because every document has headings of its own.
 * @riviere-role main
 */
export function approvedDocumentLines(
  artefacts: readonly ApprovedArtefact[],
  paths: readonly PlanningPath[],
): readonly string[] {
  return artefacts.flatMap((artefact) => {
    const file = paths.find((known) => known.documentType === artefact.documentType)?.path
    const fileAttribute = file === undefined ? '' : ` file="${file}"`
    return [
      `<document type="${artefact.documentType}"${fileAttribute}>`,
      artefact.markdown.trim(),
      '</document>',
      '',
    ]
  })
}

/**
 * One file of rules, whole, with a sentence before it about what the rules are for.
 * @riviere-role main
 */
export function rulesLines(introduction: string, rules: string): readonly string[] {
  return [introduction, '', '<rules>', rules.trim(), '</rules>', '']
}
