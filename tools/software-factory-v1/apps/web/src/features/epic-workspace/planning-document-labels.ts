import type { PlanningDocumentType } from '@software-factory/planning-published-language'

const DOCUMENT_LABELS: Readonly<Record<PlanningDocumentType, string>> = {
  'problem-definition': 'problem definition',
  'solution-exploration': 'solution exploration',
  prd: 'PRD',
  architecture: 'architecture',
  dogfooding: 'dogfooding plan',
  delivery: 'delivery plan',
}

const DOCUMENT_FILE_NAMES: Readonly<Record<PlanningDocumentType, string>> = {
  'problem-definition': 'problem-definition.md',
  'solution-exploration': 'solution-exploration.md',
  prd: 'prd.md',
  architecture: 'architecture.md',
  dogfooding: 'dogfooding.md',
  delivery: 'delivery.md',
}

/** @riviere-role ui-state-hook */
export function planningDocumentLabel(documentType: PlanningDocumentType): string {
  return DOCUMENT_LABELS[documentType]
}

/** @riviere-role ui-state-hook */
export function planningDocumentFileName(documentType: PlanningDocumentType): string {
  return DOCUMENT_FILE_NAMES[documentType]
}
