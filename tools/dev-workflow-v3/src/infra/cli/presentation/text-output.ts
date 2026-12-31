/**
 * Text for the terminal and how the process ends after it: 0 when there is nothing left to do,
 * 1 when something failed and 3 when a run waits for a person.
 *
 * @riviere-role cli-output
 */
export interface TextOutput {
  readonly text: string
  readonly exitCode: 0 | 1 | 3
}
