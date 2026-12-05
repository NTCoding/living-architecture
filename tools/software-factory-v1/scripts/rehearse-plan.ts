/**
 * The epic the main run creates and walks. It is the epic the register of the Software Factory names,
 * so the pages a person reads during the rehearsal are the pages of a real planning run.
 * @riviere-role cli-option
 */
export const EPIC_TITLE = 'The queue that names what waits on me'

/** @riviere-role cli-option */
export const EPIC_SUMMARY = 'A queue that names the one epic waiting on the maintainer.'

/**
 * The six stages the walk drives: the six that wait on a person for questions or a draft. Task creation
 * and planning complete are read instead, because they ask nothing.
 * @riviere-role cli-option
 */
export const STAGES = [
  'problem-definition',
  'solution-exploration',
  'prd',
  'architecture',
  'dogfooding',
  'delivery-planning',
] as const

/** @riviere-role cli-option */
export type WalkedStage = (typeof STAGES)[number]
