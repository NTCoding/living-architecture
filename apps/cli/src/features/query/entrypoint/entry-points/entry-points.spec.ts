import { join } from 'node:path'
import { describe, it, expect, vi } from 'vitest'
import { createProgram } from '../../../../shell/cli'
import { CliErrorCode } from '../../../../infra/cli/presentation/error-codes'
import type { TestContext } from '../../../../__fixtures__/command-test-fixtures'
import {
  assertDefined,
  createTestContext,
  setupCommandTest,
  createGraph,
  baseMetadata,
  sourceLocation,
  apiComponent,
  useCaseComponent,
  eventHandlerComponent,
  TestAssertionError,
} from '../../../../__fixtures__/command-test-fixtures'

interface EntryPointsOutput {
  success: true
  data: {
    entryPoints: Array<{
      id: string
      type: string
      name: string
      domain: string
    }>
  }
  warnings: string[]
}

function isEntryPointsOutput(value: unknown): value is EntryPointsOutput {
  if (typeof value !== 'object' || value === null) return false
  if (!('success' in value) || value.success !== true) return false
  if (!('data' in value) || typeof value.data !== 'object' || value.data === null) return false
  if (!('entryPoints' in value.data) || !Array.isArray(value.data.entryPoints)) return false
  return true
}

function parseOutput(consoleOutput: string[]): EntryPointsOutput {
  const parsed: unknown = JSON.parse(consoleOutput[0] ?? '{}')
  if (!isEntryPointsOutput(parsed)) {
    throw new TestAssertionError(`Invalid entry-points output: ${consoleOutput[0]}`)
  }
  return parsed
}

const placeOrderForm = {
  id: 'ui:checkout:ui:place-order-form',
  type: 'UI',
  name: 'Place Order Form',
  domain: 'ui',
  module: 'checkout',
  sourceLocation,
  route: '/checkout',
}

const cancelOrderApi = {
  id: 'orders:checkout:api:cancel-order',
  type: 'API',
  name: 'POST /orders/:id/cancel',
  domain: 'orders',
  module: 'checkout',
  sourceLocation,
  apiType: 'REST',
  httpMethod: 'POST',
  path: '/orders/:id/cancel',
}

const updateTrackingCron = {
  id: 'shipping:tracking:custom:update-tracking-cron',
  type: 'Custom',
  name: 'Update Tracking Cron',
  domain: 'shipping',
  module: 'tracking',
  sourceLocation,
  customTypeName: 'cronJob',
}

const exampleGraph = {
  version: '1.0',
  metadata: baseMetadata,
  components: [placeOrderForm, cancelOrderApi, useCaseComponent, updateTrackingCron],
  links: [],
}

const exampleGraphOutput = [
  '3 entry points',
  '',
  'UI      Place Order Form         ui',
  'API     POST /orders/:id/cancel  orders',
  'Custom  Update Tracking Cron     shipping',
].join('\n')

function extractExampleOutputLines(helpText: string): string[] {
  const lines = helpText.trimEnd().split('\n')
  const headingIndex = lines.indexOf('Example output:')
  if (headingIndex === -1) {
    throw new TestAssertionError('Help text has no Example output: block')
  }
  return lines.slice(headingIndex + 1).map((line) => line.replace(/^ {2}/, ''))
}

function getEntryPointsHelpText(): string {
  const queryCmd = createProgram().commands.find((cmd) => cmd.name() === 'query')
  const entryPointsCmd = queryCmd?.commands.find((cmd) => cmd.name() === 'entry-points')
  const helpChunks: string[] = []
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
    helpChunks.push(String(chunk))
    return true
  })
  assertDefined(entryPointsCmd, 'Expected entry-points command').outputHelp()
  return helpChunks.join('')
}

describe('riviere query entry-points', () => {
  describe('command registration', () => {
    it('registers entry-points command under query', () => {
      const program = createProgram()
      const queryCmd = program.commands.find((cmd) => cmd.name() === 'query')
      const entryPointsCmd = queryCmd?.commands.find((cmd) => cmd.name() === 'entry-points')
      expect(entryPointsCmd?.name()).toBe('entry-points')
    })
  })

  describe('querying entry points', () => {
    const ctx: TestContext = createTestContext()
    setupCommandTest(ctx)

    it('returns API components with no incoming links', async () => {
      await createGraph(ctx.testDir, {
        version: '1.0',
        metadata: baseMetadata,
        components: [apiComponent, useCaseComponent],
        links: [
          {
            id: 'orders:checkout:api:place-order→orders:checkout:usecase:place-order:sync',
            source: 'orders:checkout:api:place-order',
            target: 'orders:checkout:usecase:place-order',
            type: 'sync',
          },
        ],
      })

      await createProgram().parseAsync(['node', 'riviere', 'query', 'entry-points', '--json'])
      const output = parseOutput(ctx.consoleOutput)
      expect(output.success).toBe(true)
      expect(output.data.entryPoints).toHaveLength(1)
      expect(output.data.entryPoints[0]?.id).toBe('orders:checkout:api:place-order')
    })

    it('returns EventHandler components with no incoming links', async () => {
      await createGraph(ctx.testDir, {
        version: '1.0',
        metadata: baseMetadata,
        components: [eventHandlerComponent, useCaseComponent],
        links: [
          {
            id: 'orders:checkout:eventhandler:on-order-placed→orders:checkout:usecase:place-order:async',
            source: 'orders:checkout:eventhandler:on-order-placed',
            target: 'orders:checkout:usecase:place-order',
            type: 'async',
          },
        ],
      })

      await createProgram().parseAsync(['node', 'riviere', 'query', 'entry-points', '--json'])
      const output = parseOutput(ctx.consoleOutput)
      expect(output.success).toBe(true)
      expect(output.data.entryPoints).toHaveLength(1)
      expect(output.data.entryPoints[0]?.id).toBe('orders:checkout:eventhandler:on-order-placed')
    })

    it('excludes components that have incoming links', async () => {
      const secondApi = {
        id: 'orders:checkout:api:get-order',
        type: 'API',
        name: 'get-order',
        domain: 'orders',
        module: 'checkout',
        sourceLocation,
        apiType: 'REST',
        httpMethod: 'GET',
        path: '/orders/:id',
      }

      await createGraph(ctx.testDir, {
        version: '1.0',
        metadata: baseMetadata,
        components: [apiComponent, secondApi],
        links: [
          {
            id: 'orders:checkout:api:place-order→orders:checkout:api:get-order:sync',
            source: 'orders:checkout:api:place-order',
            target: 'orders:checkout:api:get-order',
            type: 'sync',
          },
        ],
      })

      await createProgram().parseAsync(['node', 'riviere', 'query', 'entry-points', '--json'])
      const output = parseOutput(ctx.consoleOutput)
      expect(output.data.entryPoints).toHaveLength(1)
      expect(output.data.entryPoints[0]?.id).toBe('orders:checkout:api:place-order')
      expect(output.data.entryPoints.some((ep) => ep.id === 'orders:checkout:api:get-order')).toBe(
        false,
      )
    })

    it('counts entry points across types and excludes UseCase components from the total', async () => {
      await createGraph(ctx.testDir, {
        version: '1.0',
        metadata: baseMetadata,
        components: [apiComponent, eventHandlerComponent, useCaseComponent],
        links: [],
      })

      await createProgram().parseAsync(['node', 'riviere', 'query', 'entry-points'])

      expect(ctx.consoleOutput).toStrictEqual([
        [
          '2 entry points',
          '',
          'API           place-order      orders',
          'EventHandler  on-order-placed  orders',
        ].join('\n'),
      ])
    })

    it('prints the count and an aligned row for each entry point', async () => {
      await createGraph(ctx.testDir, exampleGraph)

      await createProgram().parseAsync(['node', 'riviere', 'query', 'entry-points'])

      expect(ctx.consoleOutput).toStrictEqual([exampleGraphOutput])
    })

    it('prints that no entry points were found when only UseCase components exist', async () => {
      await createGraph(ctx.testDir, {
        version: '1.0',
        metadata: baseMetadata,
        components: [useCaseComponent],
        links: [],
      })

      await createProgram().parseAsync(['node', 'riviere', 'query', 'entry-points'])

      expect(ctx.consoleOutput).toStrictEqual(['No entry points found.'])
    })

    it('uses the singular noun when there is one entry point', async () => {
      await createGraph(ctx.testDir, {
        version: '1.0',
        metadata: baseMetadata,
        components: [apiComponent],
        links: [],
      })

      await createProgram().parseAsync(['node', 'riviere', 'query', 'entry-points'])

      expect(ctx.consoleOutput).toStrictEqual(['1 entry point\n\nAPI  place-order  orders'])
    })

    it('prints the same success JSON as before when --json is provided', async () => {
      await createGraph(ctx.testDir, exampleGraph)

      await createProgram().parseAsync(['node', 'riviere', 'query', 'entry-points', '--json'])

      expect(ctx.consoleOutput).toStrictEqual([
        '{"success":true,"data":{"entryPoints":[{"id":"ui:checkout:ui:place-order-form","type":"UI","name":"Place Order Form","domain":"ui","module":"checkout","sourceLocation":{"repository":"https://github.com/org/repo","filePath":"src/orders/handler.ts"},"route":"/checkout"},{"id":"orders:checkout:api:cancel-order","type":"API","name":"POST /orders/:id/cancel","domain":"orders","module":"checkout","sourceLocation":{"repository":"https://github.com/org/repo","filePath":"src/orders/handler.ts"},"apiType":"REST","httpMethod":"POST","path":"/orders/:id/cancel"},{"id":"shipping:tracking:custom:update-tracking-cron","type":"Custom","name":"Update Tracking Cron","domain":"shipping","module":"tracking","sourceLocation":{"repository":"https://github.com/org/repo","filePath":"src/orders/handler.ts"},"customTypeName":"cronJob"}]},"warnings":[]}',
      ])
    })

    it('prints the example output in --help matched to real command output', async () => {
      await createGraph(ctx.testDir, exampleGraph)
      await createProgram().parseAsync(['node', 'riviere', 'query', 'entry-points'])
      const actualOutput = assertDefined(ctx.consoleOutput[0], 'Expected entry-points output')

      const helpText = getEntryPointsHelpText()

      expect(helpText).toContain(
        'Prints the number of entry points, then a row per entry point with its type, name and domain; prints "No entry points found." instead when there are none.',
      )
      expect(helpText).toContain(
        [
          'Examples:',
          '  $ riviere query entry-points',
          '  $ riviere query entry-points --json',
        ].join('\n'),
      )
      expect(extractExampleOutputLines(helpText)).toStrictEqual(actualOutput.split('\n'))
    })
  })

  describe('error handling', () => {
    const ctx: TestContext = createTestContext()
    setupCommandTest(ctx)

    it('returns GRAPH_NOT_FOUND when no graph exists', async () => {
      await createProgram().parseAsync(['node', 'riviere', 'query', 'entry-points', '--json'])
      expect(ctx.consoleOutput.join('\n')).toContain(CliErrorCode.GraphNotFound)
    })

    it('prints the GRAPH_NOT_FOUND envelope without --json', async () => {
      const missingGraphPath = join(ctx.testDir, 'missing', 'graph.json')

      await createProgram().parseAsync([
        'node',
        'riviere',
        'query',
        'entry-points',
        '--graph',
        'missing/graph.json',
      ])

      expect(ctx.consoleOutput).toStrictEqual([
        `{"success":false,"error":{"code":"${CliErrorCode.GraphNotFound}","message":"Graph not found at ${missingGraphPath}","suggestions":[]}}`,
      ])
    })

    it.each([
      { label: 'without --json', flags: [] as const },
      { label: 'with --json', flags: ['--json'] as const },
    ])(
      'prints GRAPH_CORRUPTED when an entry-point component has no domain $label',
      async ({ flags }) => {
        const apiWithoutDomain = {
          id: 'orders:checkout:api:place-order',
          type: 'API',
          name: 'place-order',
          module: 'checkout',
          sourceLocation,
          apiType: 'REST',
          httpMethod: 'POST',
          path: '/orders',
        }
        await createGraph(ctx.testDir, {
          version: '1.0',
          metadata: baseMetadata,
          components: [apiWithoutDomain],
          links: [],
        })

        await createProgram().parseAsync(['node', 'riviere', 'query', 'entry-points', ...flags])

        expect(ctx.consoleOutput).toStrictEqual([
          `{"success":false,"error":{"code":"${CliErrorCode.GraphCorrupted}","message":"Graph file contains invalid JSON","suggestions":[]}}`,
        ])
      },
    )
  })
})
