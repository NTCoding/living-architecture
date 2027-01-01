import { describe, it, expect } from 'vitest'
import { createProgram } from '../../../../shell/cli'
import { CliErrorCode } from '../../../../infra/cli/presentation/error-codes'
import type { TestContext } from '../../../../__fixtures__/command-test-fixtures'
import {
  assertDefined,
  createTestContext,
  setupCommandTest,
  createGraph,
  sourceLocation,
  useCaseComponent,
  TestAssertionError,
} from '../../../../__fixtures__/command-test-fixtures'

const exampleGraph = {
  version: '1.0',
  metadata: {
    sources: [{ repository: 'https://github.com/org/repo' }],
    domains: {
      orders: { description: 'Order management', systemType: 'domain' },
      payment: { description: 'Payment processing', systemType: 'domain' },
      shipping: { description: 'Shipment tracking', systemType: 'domain' },
    },
  },
  components: [
    ...Array.from({ length: 12 }, (_, index) => ({
      ...useCaseComponent,
      id: `orders:checkout:usecase:step-${index}`,
      name: `step-${index}`,
    })),
    { ...useCaseComponent, id: 'payment:checkout:usecase:pay', name: 'pay', domain: 'payment' },
  ],
  links: [],
}

const unorderedDomainsGraph = {
  version: '1.0',
  metadata: {
    sources: [{ repository: 'https://github.com/org/repo' }],
    domains: {
      payments: {
        description: 'Payment processing',
        systemType: 'bff',
      },
      orders: {
        description: 'Order management',
        systemType: 'domain',
      },
    },
  },
  components: [
    {
      id: 'orders:checkout:api:place-order',
      type: 'API',
      name: 'place-order',
      domain: 'orders',
      module: 'checkout',
      sourceLocation,
      apiType: 'REST',
      httpMethod: 'POST',
      path: '/orders',
    },
    {
      id: 'payments:billing:api:process-payment',
      type: 'API',
      name: 'process-payment',
      domain: 'payments',
      module: 'billing',
      sourceLocation,
      apiType: 'REST',
      httpMethod: 'POST',
      path: '/payments',
    },
  ],
  links: [],
}

interface ComponentCounts {
  UI: number
  API: number
  UseCase: number
  DomainOp: number
  Event: number
  EventHandler: number
  Custom: number
  total: number
}

interface DomainInfo {
  name: string
  description: string
  systemType: string
  componentCounts: ComponentCounts
}

interface DomainsOutput {
  success: true
  data: { domains: DomainInfo[] }
  warnings: string[]
}

function isDomainsOutput(value: unknown): value is DomainsOutput {
  if (typeof value !== 'object' || value === null) return false
  if (!('success' in value) || value.success !== true) return false
  if (!('data' in value) || typeof value.data !== 'object' || value.data === null) return false
  if (!('domains' in value.data) || !Array.isArray(value.data.domains)) return false
  return true
}

function parseOutput(consoleOutput: string[]): DomainsOutput {
  const parsed: unknown = JSON.parse(consoleOutput[0] ?? '{}')
  if (!isDomainsOutput(parsed)) {
    throw new TestAssertionError(`Invalid domains output: ${consoleOutput[0]}`)
  }
  return parsed
}

function findDomainsCommand() {
  const program = createProgram()
  const queryCommand = assertDefined(program.commands.find((cmd) => cmd.name() === 'query'))
  return assertDefined(queryCommand.commands.find((cmd) => cmd.name() === 'domains'))
}

describe('riviere query domains', () => {
  describe('command registration', () => {
    it('registers domains command under query', () => {
      const program = createProgram()
      const queryCmd = program.commands.find((cmd) => cmd.name() === 'query')
      const domainsCmd = queryCmd?.commands.find((cmd) => cmd.name() === 'domains')
      expect(domainsCmd?.name()).toBe('domains')
    })
  })

  describe('querying domains', () => {
    const ctx: TestContext = createTestContext()
    setupCommandTest(ctx)

    it('returns domain names with component counts', async () => {
      await createGraph(ctx.testDir, {
        version: '1.0',
        metadata: {
          sources: [{ repository: 'https://github.com/org/repo' }],
          domains: {
            orders: {
              description: 'Order management',
              systemType: 'domain',
            },
          },
        },
        components: [
          {
            id: 'orders:checkout:api:place-order',
            type: 'API',
            name: 'place-order',
            domain: 'orders',
            module: 'checkout',
            sourceLocation,
            apiType: 'REST',
            httpMethod: 'POST',
            path: '/orders',
          },
          {
            id: 'orders:checkout:usecase:place-order',
            type: 'UseCase',
            name: 'place-order',
            domain: 'orders',
            module: 'checkout',
            sourceLocation,
          },
          {
            id: 'orders:checkout:usecase:cancel-order',
            type: 'UseCase',
            name: 'cancel-order',
            domain: 'orders',
            module: 'checkout',
            sourceLocation,
          },
        ],
        links: [],
      })

      await createProgram().parseAsync(['node', 'riviere', 'query', 'domains', '--json'])
      const output = parseOutput(ctx.consoleOutput)
      expect(output.success).toBe(true)
      expect(output.data.domains).toHaveLength(1)
      expect(output.data.domains[0]).toMatchObject({
        name: 'orders',
        description: 'Order management',
        systemType: 'domain',
        componentCounts: {
          API: 1,
          UseCase: 2,
          total: 3,
        },
      })
    })

    it('returns all domains from graph metadata in graph order', async () => {
      await createGraph(ctx.testDir, unorderedDomainsGraph)

      await createProgram().parseAsync(['node', 'riviere', 'query', 'domains', '--json'])
      const output = parseOutput(ctx.consoleOutput)
      expect(output.data.domains.map((domain) => domain.name)).toStrictEqual(['payments', 'orders'])
    })

    it('prints domains in graph order when --json is not provided', async () => {
      await createGraph(ctx.testDir, unorderedDomainsGraph)
      await createProgram().parseAsync(['node', 'riviere', 'query', 'domains'])

      expect(ctx.consoleOutput).toStrictEqual([
        '2 domains\n\npayments  1 component\norders    1 component',
      ])
    })

    it('prints the number of domains in the graph when --json is not provided', async () => {
      await createGraph(ctx.testDir, exampleGraph)
      await createProgram().parseAsync(['node', 'riviere', 'query', 'domains'])

      const total = Object.keys(exampleGraph.metadata.domains).length
      expect(ctx.consoleOutput[0]?.split('\n')[0]).toBe(`${total} domains`)
    })

    it('prints an aligned row per domain when --json is not provided', async () => {
      await createGraph(ctx.testDir, exampleGraph)
      await createProgram().parseAsync(['node', 'riviere', 'query', 'domains'])

      expect(ctx.consoleOutput).toStrictEqual([
        [
          '3 domains',
          '',
          'orders    12 components',
          'payment    1 component',
          'shipping   0 components',
        ].join('\n'),
      ])
    })

    it('prints the exact JSON line when --json is provided', async () => {
      await createGraph(ctx.testDir, exampleGraph)
      await createProgram().parseAsync(['node', 'riviere', 'query', 'domains', '--json'])

      const expected = {
        success: true,
        data: {
          domains: [
            {
              name: 'orders',
              description: 'Order management',
              systemType: 'domain',
              componentCounts: {
                UI: 0,
                API: 0,
                UseCase: 12,
                DomainOp: 0,
                Event: 0,
                EventHandler: 0,
                Custom: 0,
                total: 12,
              },
            },
            {
              name: 'payment',
              description: 'Payment processing',
              systemType: 'domain',
              componentCounts: {
                UI: 0,
                API: 0,
                UseCase: 1,
                DomainOp: 0,
                Event: 0,
                EventHandler: 0,
                Custom: 0,
                total: 1,
              },
            },
            {
              name: 'shipping',
              description: 'Shipment tracking',
              systemType: 'domain',
              componentCounts: {
                UI: 0,
                API: 0,
                UseCase: 0,
                DomainOp: 0,
                Event: 0,
                EventHandler: 0,
                Custom: 0,
                total: 0,
              },
            },
          ],
        },
        warnings: [],
      }
      expect(ctx.consoleOutput).toStrictEqual([JSON.stringify(expected)])
    })

    it('prints a singular total and component count for one domain with one component', async () => {
      await createGraph(ctx.testDir, {
        version: '1.0',
        metadata: {
          sources: [{ repository: 'https://github.com/org/repo' }],
          domains: {
            orders: { description: 'Order management', systemType: 'domain' },
          },
        },
        components: [useCaseComponent],
        links: [],
      })
      await createProgram().parseAsync(['node', 'riviere', 'query', 'domains'])

      expect(ctx.consoleOutput).toStrictEqual(['1 domain\n\norders  1 component'])
    })

    it('shows the example output from the help text matching the command output', async () => {
      await createGraph(ctx.testDir, exampleGraph)
      await createProgram().parseAsync(['node', 'riviere', 'query', 'domains'])

      const helpParts: string[] = []
      const domainsCommand = findDomainsCommand()
      domainsCommand.configureOutput({ writeOut: (chunk: string) => helpParts.push(chunk) })
      domainsCommand.outputHelp()

      const helpLines = helpParts.join('').trimEnd().split('\n')
      const heading = assertDefined(helpLines.indexOf('Example output:'))
      const exampleLines = helpLines.slice(heading + 1).map((line) => line.replace(/^ {2}/, ''))

      expect(exampleLines.join('\n')).toBe(ctx.consoleOutput.join('\n'))
    })
  })

  describe('error handling', () => {
    const ctx: TestContext = createTestContext()
    setupCommandTest(ctx)

    it('prints the exact GRAPH_NOT_FOUND JSON line when --json is not provided', async () => {
      const missingGraphPath = `${ctx.testDir}/.riviere/graph.json`
      await createProgram().parseAsync([
        'node',
        'riviere',
        'query',
        'domains',
        '--graph',
        missingGraphPath,
      ])

      expect(ctx.consoleOutput).toStrictEqual([
        JSON.stringify({
          success: false,
          error: {
            code: CliErrorCode.GraphNotFound,
            message: `Graph not found at ${missingGraphPath}`,
            suggestions: [],
          },
        }),
      ])
    })

    it('returns GRAPH_NOT_FOUND when no graph exists', async () => {
      await createProgram().parseAsync(['node', 'riviere', 'query', 'domains', '--json'])
      expect(ctx.consoleOutput.join('\n')).toContain(CliErrorCode.GraphNotFound)
    })
  })
})
