/** @riviere-role published-language-enumeration */
export const THINKING_LEVELS = ['off', 'low', 'medium', 'high'] as const

/** @riviere-role published-language-enumeration-type */
export type ThinkingLevel = (typeof THINKING_LEVELS)[number]

/**
 * What a run was started with.
 * @riviere-role published-language-data-structure
 */
export interface RunSettings {
  readonly model: string
  readonly observerModel: string
  readonly thinking: ThinkingLevel
}
