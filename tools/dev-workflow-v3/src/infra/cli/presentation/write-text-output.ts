import type { TextOutput } from './text-output'

/** @riviere-role cli-response-writer */
export function writeTextOutput(output: TextOutput): void {
  if (output.exitCode === 1) process.stderr.write(`${output.error}\n`)
  if (output.text !== null) process.stdout.write(`${output.text}\n`)
  process.exitCode = output.exitCode
}
