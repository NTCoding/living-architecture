import type { ReactElement } from 'react'
import { ChromaticAuraReading } from './chromatic-aura-reading'
import { DraftingLinenReading } from './drafting-linen-reading'
import { LiquidBlocksReading } from './liquid-blocks-reading'
import { LuminousHaloReading } from './luminous-halo-reading'
import { NavyCrownReading } from './navy-crown-reading'
import type { ReadingOptionProps } from './reading-cad-spec-strip'

const READING_CAD_TREATMENTS = [
  'luminous-halo',
  'chromatic-aura',
  'navy-crown',
  'liquid-blocks',
  'drafting-linen',
] as const

/** @riviere-role ui-component */
export type ReadingCadTreatment = (typeof READING_CAD_TREATMENTS)[number]

/** @riviere-role ui-component */
export function readingCadTreatments(): readonly ReadingCadTreatment[] {
  return READING_CAD_TREATMENTS
}

/** @riviere-role ui-component */
export function ReadingCadSurface({
  treatment,
  viewMode,
  content,
  specTokens,
  initialSyncState,
}: Readonly<ReadingOptionProps & { readonly treatment: ReadingCadTreatment }>): ReactElement {
  switch (treatment) {
    case 'luminous-halo':
      return (
        <LuminousHaloReading
          viewMode={viewMode}
          content={content}
          specTokens={specTokens}
          initialSyncState={initialSyncState}
        />
      )
    case 'chromatic-aura':
      return (
        <ChromaticAuraReading
          viewMode={viewMode}
          content={content}
          specTokens={specTokens}
          initialSyncState={initialSyncState}
        />
      )
    case 'navy-crown':
      return (
        <NavyCrownReading
          viewMode={viewMode}
          content={content}
          specTokens={specTokens}
          initialSyncState={initialSyncState}
        />
      )
    case 'liquid-blocks':
      return (
        <LiquidBlocksReading
          viewMode={viewMode}
          content={content}
          specTokens={specTokens}
          initialSyncState={initialSyncState}
        />
      )
    case 'drafting-linen':
      return (
        <DraftingLinenReading
          viewMode={viewMode}
          content={content}
          specTokens={specTokens}
          initialSyncState={initialSyncState}
        />
      )
  }
}
