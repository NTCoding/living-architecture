import { createRequire } from 'node:module'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'
import type { RoleEnforcementRunner } from '@living-architecture/riviere-role-enforcement-domain-model'
import {
  createOxlintRoleEnforcementRunner,
  PackageConfigFilter,
  RoleEnforcementProjectRepository,
  RunRoleEnforcement,
  runOxlint,
} from '@living-architecture/riviere-role-enforcement-use-cases'

const requireFromHere = createRequire(import.meta.url)
const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const factoryDir = path.resolve(scriptDir, '..')
const configModulePath = path.join(factoryDir, '.riviere', 'role-enforcement.config.ts')
const pluginPath = requireFromHere.resolve(
  '@living-architecture/riviere-role-enforcement-domain-model/plugin',
)
const oxlintRunner = createOxlintRoleEnforcementRunner(runOxlint, pluginPath)

const guardedRunner: RoleEnforcementRunner = (input) => {
  if (input.lintTargets.length === 0) {
    return {
      exitCode: 0,
      stderr: '',
      stdout: 'No @software-factory/* source files to check yet.\n',
    }
  }
  return oxlintRunner(input)
}

const packageFlagIndex = process.argv.indexOf('--package')
const packageFilter = packageFlagIndex >= 0 ? process.argv[packageFlagIndex + 1] : undefined

const application = new RunRoleEnforcement({
  now: () => performance.now(),
  projectRepository: new RoleEnforcementProjectRepository(new PackageConfigFilter()),
  runner: guardedRunner,
})

const result = application.execute({
  configDir: factoryDir,
  configModulePath,
  ...(packageFilter === undefined ? {} : { packageFilter }),
})

if (result.stdout !== '') {
  process.stdout.write(result.stdout)
}
if (result.stderr !== '') {
  process.stderr.write(result.stderr)
}
process.stderr.write(
  `Software Factory role enforcement completed in ${Math.round(result.durationMs)}ms\n`,
)
process.exitCode = result.exitCode
