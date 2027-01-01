import { AgentAction } from '@living-architecture/dev-workflow-v3-domain-model'

/** @riviere-role command-use-case-input */
export type CheckAgentActionInput =
  | {
      readonly kind: 'command'
      readonly command: string
      readonly workspacePath: string
      /** The folder that the agent asked to work in, or null for the workspace itself. */
      readonly directory: string | null
      readonly readOnly: boolean
    }
  | { readonly kind: 'file-read'; readonly path: string }
  | { readonly kind: 'file-change'; readonly path: string | null }

/** @riviere-role command-use-case-result */
export interface CheckAgentActionResult {
  readonly refusal: string | null
}

/** @riviere-role command-use-case */
export class CheckAgentAction {
  execute(input: CheckAgentActionInput): CheckAgentActionResult {
    return { refusal: AgentAction.parse(input).refusal() }
  }
}
