# Readable query output

## 1. New functionality added in this PRD to verify

`riviere query domains` and `riviere query entry-points` print a readable list without `--json`. The help text and the docs describe that list.

1. `riviere query domains` prints the total number of domains, then a row per domain with its number of components. Reference: PRD, section 5 "The list of domains".
2. `riviere query entry-points` prints the total number of entry points. Each one has a row below it that shows its type first, then its name. The last column is its domain. Reference: PRD, section 5 "The list of entry points".
3. The columns of both lists are aligned. A count of 1 has a singular noun. Reference: PRD, section 5 "Both lists".
4. Both commands print a sentence for a graph without any domains or entry points. Reference: PRD, section 5 "Both lists".
5. The JSON of both commands is printed by the new formatter and writer, but the text stays identical. Reference: architecture, sections 2 and 6.
6. The line of JSON about a graph file that can't be loaded is printed by the new code too. It stays identical, whether `--json` is set or not. Reference: architecture, section 6.
7. The help text of both commands describes the list and shows an example. Reference: PRD, section 5 "The explanation for new users".
8. The docs generator writes that example into the reference page. Reference: architecture, sections 2 and 3.

## 2. What dogfooding exists today

`ecommerce-demo-app` doesn't use either of the 2 commands. These parts of it are relevant:

- `.riviere/graph.json` in the demo app is a complete graph with 7 domains and 19 entry points. It was last changed on 31 December 2025.
- `.riviere/config/extraction.config.json` in the demo app refers to 7 modules. That's the number that the total of the domains has to equal.
- `scripts/verify-extraction.mjs` and `scripts/verify-connections.mjs` in the demo app compare the result of `riviere extract` with lists that were verified by hand. They don't read the graph, so they can't find a mistake in a query.
- The demo app only accepts published versions of the CLI. It can't run the new lists before they're released.

These tests exist in this repository:

- `apps/cli/src/features/query/entrypoint/domains/domains.spec.ts` and `apps/cli/src/features/query/entrypoint/entry-points/entry-points.spec.ts` run the commands on small graphs. They only look at the values in the JSON, which means they wouldn't notice a change in its text.
- Each of them contains a test that proves the silence without `--json`. This epic replaces those 2 tests.

## 3. What new dogfooding to add

The work below belongs to the 2 deliverables that build the lists. There isn't a separate deliverable for dogfooding and the demo app doesn't change. That's why its README doesn't change either.

### The list of domains matches the graph before the merge

- Purpose: prove that the total and the rows of `riviere query domains` are the ones in the graph.
- Capability and journey: the maintainer runs `riviere query domains` on the graph of `ecommerce-demo-app`. They see 7 domains, which is the number of modules in the extraction configuration of that app.
- Why it matters: an incorrect total makes a new user repair a configuration that was correct. That's the most expensive mistake this epic can make.
- Verifies: everything in section 1 except number 2, as far as it's about the list of domains.

**The automatic check.** `apps/cli/src/features/query/entrypoint/domains/domains.spec.ts` compares the list with an example graph. That graph goes above the tests in the same file. `useCaseComponent` comes from `apps/cli/src/__fixtures__/command-test-fixtures.ts`, which already exports it.

```typescript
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
```

These 2 tests replace the test about the silence. They go into the same `describe` block, because they use its `ctx`.

```typescript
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
```

The same 5 lines are the example in the help text. The architecture also requires these tests in this file:

- the sentence for a graph without domains
- the exact line of JSON with `--json`
- the exact line of JSON for a missing graph, without `--json`
- the example in the help text against the output for `exampleGraph`

**The check by the maintainer.** They do this on the branch before the merge. The folder `ecommerce-demo-app` has to be beside this repository.

```bash
pnpm nx build riviere-cli
node apps/cli/dist/bin.js query domains --graph ../ecommerce-demo-app/.riviere/graph.json
```

For the graph as it is today, the terminal shows this:

```text
7 domains

orders-domain         24 components
inventory-domain      14 components
shipping-domain       14 components
payment-domain        11 components
notifications-domain  10 components
bff                    2 components
ui                     1 component
```

Then they look at the docs. The command below copies the generated reference page into the docs and prints the address of the site.

```bash
pnpm nx serve docs
```

The page "CLI reference" shows the example with 3 domains below the commands of `domains`. The columns are aligned there too.

**How the checks fit beside the existing ones.** The tests run in the existing `test` target of `apps/cli`, so the CI job of this repository runs them without any change. The check by the maintainer doesn't add a file.

### The list of entry points matches the graph before the merge

- Purpose: prove that the total and the rows of `riviere query entry-points` are the ones in the graph.
- Capability and journey: the maintainer runs `riviere query entry-points` on the graph of `ecommerce-demo-app`. They see 19 entry points and find one that they know, such as "DELETE /orders/:orderId".
- Why it matters: a new user recognises their application by its entry points. A missing row makes them think that the extraction failed.
- Verifies: everything in section 1 except number 1, as far as it's about the list of entry points.

**The automatic check.** `apps/cli/src/features/query/entrypoint/entry-points/entry-points.spec.ts` compares the list with this example graph. The graph also contains a use case, which isn't an entry point. The constants that it reuses come from `apps/cli/src/__fixtures__/command-test-fixtures.ts`.

```typescript
const exampleGraph = {
  version: '1.0',
  metadata: {
    sources: [{ repository: 'https://github.com/org/repo' }],
    domains: {
      ui: { description: 'Web shop', systemType: 'ui' },
      orders: { description: 'Order management', systemType: 'domain' },
      shipping: { description: 'Shipment tracking', systemType: 'domain' },
    },
    customTypes: { cronJob: { description: 'A scheduled task' } },
  },
  components: [
    {
      id: 'ui:checkout:ui:place-order-form',
      type: 'UI',
      name: 'Place Order Form',
      domain: 'ui',
      module: 'checkout',
      route: '/checkout',
      sourceLocation,
    },
    {
      ...apiComponent,
      id: 'orders:checkout:api:cancel-order',
      name: 'POST /orders/:id/cancel',
      path: '/orders/:id/cancel',
    },
    { ...useCaseComponent, id: 'orders:checkout:usecase:cancel-order', name: 'cancel-order' },
    {
      id: 'shipping:tracking:custom:update-tracking',
      type: 'Custom',
      customTypeName: 'cronJob',
      name: 'Update Tracking Cron',
      domain: 'shipping',
      module: 'tracking',
      sourceLocation,
    },
  ],
  links: [],
}
```

These 2 tests replace the test about the silence in this file:

```typescript
it('prints the number of entry points in the graph when --json is not provided', async () => {
  await createGraph(ctx.testDir, exampleGraph)
  await createProgram().parseAsync(['node', 'riviere', 'query', 'entry-points'])

  const total = exampleGraph.components.filter(({ type }) => type !== 'UseCase').length
  expect(ctx.consoleOutput[0]?.split('\n')[0]).toBe(`${total} entry points`)
})

it('prints an aligned row per entry point when --json is not provided', async () => {
  await createGraph(ctx.testDir, exampleGraph)
  await createProgram().parseAsync(['node', 'riviere', 'query', 'entry-points'])

  expect(ctx.consoleOutput).toStrictEqual([
    [
      '3 entry points',
      '',
      'UI      Place Order Form         ui',
      'API     POST /orders/:id/cancel  orders',
      'Custom  Update Tracking Cron     shipping',
    ].join('\n'),
  ])
})
```

The same 5 lines are the example in the help text. The other tests that the architecture requires are the same as for the list of domains.

**The check by the maintainer.** They do this on the branch before the merge, in the same way as for the domains:

```bash
pnpm nx build riviere-cli
node apps/cli/dist/bin.js query entry-points --graph ../ecommerce-demo-app/.riviere/graph.json
```

For the graph as it is today, the terminal shows this:

```text
19 entry points

UI            OrderPage                            ui
API           PUT /shipments/:shipmentId/dispatch  shipping-domain
API           DELETE /orders/:orderId              orders-domain
EventHandler  handleOrderConfirmed                 shipping-domain
EventHandler  handleShipmentDelivered              notifications-domain
EventHandler  handleOrderPlaced                    payment-domain
EventHandler  handlePaymentCompleted               notifications-domain
EventHandler  handleOrderPlaced                    notifications-domain
EventHandler  handleOrderPlaced                    inventory-domain
EventHandler  handleShipmentDispatched             notifications-domain
EventHandler  handleShipmentCreated                inventory-domain
EventHandler  handleShipmentDelivered              orders-domain
EventHandler  handlePaymentFailed                  orders-domain
EventHandler  handleOrderCancelled                 inventory-domain
EventHandler  handlePaymentCompleted               orders-domain
EventHandler  handleInventoryReserved              orders-domain
EventHandler  handleShipmentDispatched             orders-domain
EventHandler  handleOrderCancelled                 payment-domain
Custom        update-tracking                      shipping-domain
```

Then they look at the example of `entry-points` on the page "CLI reference" with `pnpm nx serve docs`.

**How the checks fit beside the existing ones.** The tests run in the same target as the ones for the domains. The list formatter that they use is already there by then, because the list of domains is built first.

## 4. Blockers

There aren't any blockers for this epic. A question is still open:

- An automatic check in `ecommerce-demo-app` isn't part of this epic. Is it needed later? It would compare both lists with the graph of that app on every change, which proves the published version. It can only be added once the demo app uses a version of the CLI that contains the lists.
