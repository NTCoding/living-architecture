/**
 * Text for the terminal and how the process ends after it: 0 when there is nothing left to do,
 * 1 when something failed and 3 when a run waits for a person. The reason of a failure goes to
 * stderr.
 *
 * @riviere-role cli-output
 */
export type TextOutput =
  | { readonly text: string; readonly exitCode: 0 | 3 }
  | { readonly text: string | null; readonly exitCode: 1; readonly error: string }
