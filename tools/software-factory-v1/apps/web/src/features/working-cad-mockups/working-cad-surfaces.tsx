import type { ReactElement } from 'react'
import { BlueprintScannerWorking } from './blueprint-scanner-working'
import { IsometricBlueprintWorking } from './isometric-blueprint-working'
import { LiquidCrystalliseWorking } from './liquid-crystallise-working'
import type { SubmittedAnswerItem } from './problem-definition-workspace-frame'
import { SpatialCompassWorking } from './spatial-compass-working'
import { VernierPipelineWorking } from './vernier-pipeline-working'

const WORKING_CAD_TREATMENTS = [
  'blueprint-scanner',
  'isometric-blueprint',
  'liquid-crystallise',
  'vernier-pipeline',
  'spatial-compass',
] as const

/** @riviere-role ui-component */
export type WorkingCadTreatment = (typeof WORKING_CAD_TREATMENTS)[number]

/** @riviere-role ui-component */
export function workingCadTreatments(): readonly WorkingCadTreatment[] {
  return WORKING_CAD_TREATMENTS
}

/** @riviere-role ui-component */
export function WorkingCadSurface({
  treatment,
  answers,
}: Readonly<{
  readonly treatment: WorkingCadTreatment
  readonly answers: readonly SubmittedAnswerItem[]
}>): ReactElement {
  switch (treatment) {
    case 'blueprint-scanner':
      return <BlueprintScannerWorking answers={answers} />
    case 'isometric-blueprint':
      return <IsometricBlueprintWorking answers={answers} />
    case 'liquid-crystallise':
      return <LiquidCrystalliseWorking />
    case 'vernier-pipeline':
      return <VernierPipelineWorking answers={answers} />
    case 'spatial-compass':
      return <SpatialCompassWorking answers={answers} />
  }
}
