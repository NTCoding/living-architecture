import type { TextOutput } from './text-output'

/** @riviere-role cli-response-writer */
export function writeTextOutput(output: TextOutput): void {
  console.log(output.text)
}
