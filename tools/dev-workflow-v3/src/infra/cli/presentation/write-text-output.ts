import type { TextOutput } from './text-output'

/** @riviere-role cli-response-writer */
export function writeTextOutput(output: TextOutput): void {
  process.stdout.write(`${output.text}\n`)
  process.exitCode = output.exitCode
}
