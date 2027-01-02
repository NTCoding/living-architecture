import {
  AGENT_EDIT_KINDS,
  PLANNING_DOCUMENT_TYPES,
  type AgentEditKind,
  type PlanningDocumentType,
} from '@software-factory/planning-published-language'

interface EditRecordOptions {
  readonly epic?: string
  readonly doc?: string
  readonly kind?: string
}

type EditRecordOptionsResult =
  | {
      readonly success: true
      readonly epicSlug: string
      readonly docType: PlanningDocumentType
      readonly kind: AgentEditKind
    }
  | { readonly success: false; readonly message: string }

/** @riviere-role entrypoint-cli-input-parser */
export function parseEditRecordOptions(options: EditRecordOptions): EditRecordOptionsResult {
  if (options.epic === undefined || options.doc === undefined || options.kind === undefined) {
    return { success: false, message: 'edit record needs --epic, --doc and --kind.' }
  }
  const docType = PLANNING_DOCUMENT_TYPES.find((candidate) => candidate === options.doc)
  const kind = AGENT_EDIT_KINDS.find((candidate) => candidate === options.kind)
  if (docType === undefined || kind === undefined) {
    return {
      success: false,
      message: `Unknown document or edit kind. Use one of ${PLANNING_DOCUMENT_TYPES.join(', ')} with ${AGENT_EDIT_KINDS.join(' or ')}.`,
    }
  }
  return { success: true, epicSlug: options.epic, docType, kind }
}
