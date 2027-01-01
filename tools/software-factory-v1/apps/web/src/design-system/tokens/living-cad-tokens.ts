import rawTokens from './tokens.json'

/** @riviere-role ui-design-system-token */
export interface LivingCadTokens {
  readonly radiusPx: number
  readonly commentWidthPx: number
  readonly proseMeasurePx: number
  /** The value of every CSS variable that the pages take from the design tokens. */
  readonly cssVariables: Readonly<Record<string, string>>
}

/** @riviere-role ui-design-system-token */
export const LIVING_CAD_TOKENS: LivingCadTokens = {
  radiusPx: 5,
  commentWidthPx: 320,
  proseMeasurePx: 680,
  cssVariables: {
    '--cad-navy': rawTokens.livingCad.color.command.navy.$value,
    '--cad-navy-elevated': rawTokens.livingCad.color.command.elevated.$value,
    '--cad-navy-border': rawTokens.livingCad.color.command.border.$value,
    '--cad-navy-fg': rawTokens.livingCad.color.command.foreground.$value,
    '--cad-navy-muted': rawTokens.livingCad.color.command.muted.$value,
    '--cad-paper': rawTokens.livingCad.color.canvas.paper.$value,
    '--cad-column': rawTokens.livingCad.color.canvas.column.$value,
    '--cad-surface': rawTokens.livingCad.color.surface.white.$value,
    '--cad-ink': rawTokens.livingCad.color.ink.primary.$value,
    '--cad-ink-2': rawTokens.livingCad.color.ink.secondary.$value,
    '--cad-ink-3': rawTokens.livingCad.color.ink.muted.$value,
    '--cad-line': rawTokens.livingCad.color.ink.line.$value,
    '--cad-line-soft': rawTokens.livingCad.color.ink.lineSoft.$value,
    '--cad-blue': rawTokens.livingCad.color.signal.cobalt.$value,
    '--cad-cyan': rawTokens.livingCad.color.signal.cyan.$value,
    '--cad-teal': rawTokens.livingCad.color.signal.teal.$value,
    '--cad-amber': rawTokens.livingCad.color.signal.amber.$value,
    '--cad-crimson': rawTokens.livingCad.color.signal.crimson.$value,
  },
}

/** @riviere-role ui-design-system-token */
export type SignalTone = 'neutral' | 'cobalt' | 'teal' | 'amber' | 'crimson'
