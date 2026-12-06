import rawTokens from './tokens.json'

/** @riviere-role ui-design-system-token */
export interface LivingCadTokens {
  readonly radiusPx: number
  readonly gridMinorPx: number
  readonly gridMajorPx: number
  readonly commandBarHeightPx: number
  readonly rulerHeightPx: number
  readonly railWidthPx: number
  readonly proseMeasurePx: number
  readonly cssVariables: Readonly<Record<string, string>>
}

/** @riviere-role ui-design-system-token */
export const LIVING_CAD_TOKENS: LivingCadTokens = {
  radiusPx: 5,
  gridMinorPx: 21,
  gridMajorPx: 84,
  commandBarHeightPx: 48,
  rulerHeightPx: 22,
  railWidthPx: 204,
  proseMeasurePx: 680,
  cssVariables: {
    navy: rawTokens.livingCad.color.command.navy.$value,
    navyElevated: rawTokens.livingCad.color.command.elevated.$value,
    navyBorder: rawTokens.livingCad.color.command.border.$value,
    paper: rawTokens.livingCad.color.canvas.paper.$value,
    inkPrimary: rawTokens.livingCad.color.ink.primary.$value,
    inkSecondary: rawTokens.livingCad.color.ink.secondary.$value,
    inkMuted: rawTokens.livingCad.color.ink.muted.$value,
    cobalt: rawTokens.livingCad.color.signal.cobalt.$value,
    teal: rawTokens.livingCad.color.signal.teal.$value,
    amber: rawTokens.livingCad.color.signal.amber.$value,
    crimson: rawTokens.livingCad.color.signal.crimson.$value,
  },
}

/** @riviere-role ui-design-system-token */
export type SignalTone = 'neutral' | 'cobalt' | 'teal' | 'amber' | 'crimson'
