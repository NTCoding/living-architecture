import { appendFileSync } from 'node:fs'
import path from 'node:path'

/** Writes the arguments it gets beside the script's log and refuses what works on issue 404. */
const args = process.argv.slice(2)
const recording = process.env['RECORDED_BUILD_COMMANDS']
if (recording !== undefined) {
  appendFileSync(path.resolve(recording), `${JSON.stringify(args)}\n`)
}
if (args[0] === 'models') {
  process.stdout.write('demo/model\ndemo/observer\n')
} else if (args[1] === '404') {
  process.stderr.write('Another factory command already works on 404.\n')
  process.exitCode = 1
} else {
  process.stdout.write('The run has started.\n')
}
