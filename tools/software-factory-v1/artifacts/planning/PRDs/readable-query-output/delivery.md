# Readable query output

## 1. Delivery summary

The epic has a single milestone with 2 deliverables. Each of them makes a command readable, including its JSON, its help text and its part of the docs. The list of domains comes first and brings the shared code. The list of entry points uses that code. Every merge to main publishes a new version, so users have the list of domains before the other list is finished.

## 2. Milestones and deliverables

### M1: Both query commands print a list that a person can read

#### D1.1: Print the domains of a graph as a readable list (#605)

- Value: somebody who runs `riviere query domains` sees how many domains the graph contains. They also see the number of components of each one, so they don't repair a configuration that was correct.
- Acceptance criteria:
  - **Rule:** Without `--json`, `riviere query domains` prints the total, then an aligned row per domain with its number of components.

    **Example:** A graph has 3 domains. One of them doesn't have any components.

    Given `.riviere/graph.json` contains this graph, written as the constant `exampleGraph` in `apps/cli/src/features/query/entrypoint/domains/domains.spec.ts`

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

    When running `riviere query domains`

    Then it prints this text and exits with 0

    ```text
    3 domains

    orders    12 components
    payment    1 component
    shipping   0 components
    ```
  - **Rule:** The total and the rows are the ones in the graph, in the order of the graph.

    **Example:** The graph of `ecommerce-demo-app` has 7 domains.

    Given the file `.riviere/graph.json` of `ecommerce-demo-app`, as it was on 1 January 2027

    When running `node apps/cli/dist/bin.js query domains --graph ../ecommerce-demo-app/.riviere/graph.json`

    Then it prints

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
  - **Rule:** A count of 1 has a singular noun.

    **Example:** A graph has a single domain with a single component.

    Given the graph

    ```json
    {
      "version": "1.0",
      "metadata": {
        "sources": [{ "repository": "https://github.com/org/repo" }],
        "domains": { "orders": { "description": "Order management", "systemType": "domain" } }
      },
      "components": [
        {
          "id": "orders:checkout:usecase:place-order",
          "type": "UseCase",
          "name": "place-order",
          "domain": "orders",
          "module": "checkout",
          "sourceLocation": { "repository": "https://github.com/org/repo", "filePath": "src/orders/handler.ts" }
        }
      ],
      "links": []
    }
    ```

    When running `riviere query domains`

    Then it prints

    ```text
    1 domain

    orders  1 component
    ```
  - **Rule:** The list is the same on a screen and in a file, without a shortened row.

    **Example:** The list is written to `domains.txt`.

    Given `exampleGraph` from the first criterion

    When running `riviere query domains > domains.txt`

    Then `domains.txt` contains the same 5 lines as the terminal.
  - **Rule:** The output with `--json` is identical to the output before the change, character by character.

    **Example:** `exampleGraph` is printed as JSON.

    Given `exampleGraph` from the first criterion

    When running `riviere query domains --json`

    Then it prints this single line

    ```json
    {"success":true,"data":{"domains":[{"name":"orders","description":"Order management","systemType":"domain","componentCounts":{"UI":0,"API":0,"UseCase":12,"DomainOp":0,"Event":0,"EventHandler":0,"Custom":0,"total":12}},{"name":"payment","description":"Payment processing","systemType":"domain","componentCounts":{"UI":0,"API":0,"UseCase":1,"DomainOp":0,"Event":0,"EventHandler":0,"Custom":0,"total":1}},{"name":"shipping","description":"Shipment tracking","systemType":"domain","componentCounts":{"UI":0,"API":0,"UseCase":0,"DomainOp":0,"Event":0,"EventHandler":0,"Custom":0,"total":0}}]},"warnings":[]}
    ```
  - **Rule:** A graph file that can't be loaded still results in the same line of JSON, whether `--json` is set or not.

    **Example:** The graph file doesn't exist.

    Given the folder `/tmp/shop` without a file `.riviere/graph.json`

    When running `riviere query domains --graph /tmp/shop/.riviere/graph.json`

    Then it prints this single line and exits with 0

    ```json
    {"success":false,"error":{"code":"GRAPH_NOT_FOUND","message":"Graph not found at /tmp/shop/.riviere/graph.json","suggestions":[]}}
    ```
  - **Rule:** The help text describes the list and shows an example that the command really prints.

    **Example:** Somebody reads the help of `domains`.

    Given `exampleGraph` from the first criterion

    When running `riviere query domains --help`

    Then the help text contains this block

    ```text
    Prints the number of domains, then a row per domain with its number of components.

    Examples:
      $ riviere query domains
      $ riviere query domains --json

    Example output:
      3 domains

      orders    12 components
      payment    1 component
      shipping   0 components
    ```

    And the lines below "Example output:" are the same as the output of `riviere query domains` for `exampleGraph`, apart from the 2 spaces in front.
  - **Rule:** The reference page shows the example from the help text, with its empty line and its columns.

    **Example:** The reference page is generated again.

    Given the help text from the previous criterion

    When running `pnpm nx generate-docs riviere-cli`

    Then the section about `domains` in `apps/cli/docs/generated/cli-reference.md` ends with

    ````markdown
    **Examples:**
    ```bash
    riviere query domains
    riviere query domains --json
    ```

    ```text
    3 domains

    orders    12 components
    payment    1 component
    shipping   0 components
    ```
    ````

    And the sections about the other commands haven't changed

    And `apps/docs/reference/cli/cli-reference.md` is an exact copy of that file.
  - **Rule:** The command formats its output before a separate writer prints it.

    **Example:** The command doesn't print anything itself.

    Given `apps/cli/src/features/query/entrypoint/domains/entrypoint.ts`

    When reading the action of the command

    Then it passes the result of the query to `formatDomains`

    And it passes the output of `formatDomains` to `writeTextOutput`

    And it doesn't contain `console.log`

    And `pnpm nx role-check riviere-cli` passes.
  - **Rule:** The shared list code doesn't know what it lists.

    **Example:** `formatList` is used for domains.

    Given the new file format-list.ts in `apps/cli/src/infra/cli/presentation`

    When reading its code and its imports

    Then it doesn't mention domains, components or entry points

    And it doesn't import any code from a feature or from another package.
  - **Rule:** The change stays inside the command line app and its docs, without an extra dependency.

    **Example:** The branch is compared with main.

    Given the branch of this deliverable

    When running `git diff --stat main -- packages apps/cli/package.json`

    Then it doesn't print anything.
- Verification:
  - `pnpm verify` passes. It includes the tests of `exampleGraph`, which are in section 3 of the dogfooding document. They replace the test that proves the silence without `--json`.
  - The maintainer runs `pnpm nx build riviere-cli` on the branch. Then they run `node apps/cli/dist/bin.js query domains --graph ../ecommerce-demo-app/.riviere/graph.json` and see the list from the second criterion. The folder `ecommerce-demo-app` has to be beside this repository.
  - `diff <(npx --yes --package=@living-architecture/riviere-cli@latest riviere query domains --json --graph ../ecommerce-demo-app/.riviere/graph.json) <(node apps/cli/dist/bin.js query domains --json --graph ../ecommerce-demo-app/.riviere/graph.json)` doesn't print anything. It compares the published version with the branch, so it has to run before the merge.
  - `pnpm nx serve docs` prints the address of the docs. The page "CLI reference" shows the example with aligned columns below the commands of `domains`.
  - The reviewers that the factory runs on the pull request approve it.
- Dependencies:
  - None
- Out of scope:
  - The other query commands keep their current output. They're probably needed later: `project-memory/ideas/readable-output-for-other-query-commands/idea.md`
  - A readable message about a graph file that can't be loaded is needed later: `project-memory/ideas/readable-output-for-other-query-commands/idea.md`
  - An automatic check of the list in `ecommerce-demo-app` isn't needed.
  - Colours, new options, a pager and a warning about a domain with 0 components aren't needed.
  - The spec of the command doesn't test an empty list of domains, because a graph always contains at least 1 domain. The spec of the shared list tests the sentence for an empty list.
- Source refs:
  - PRD: sections 5, 6 and 7
  - Architecture: sections 2, 3 and 6
  - Dogfooding: section 3, "The list of domains matches the graph before the merge"

#### D1.2: Print the entry points of a graph as a readable list (#606)

- Value: somebody who runs `riviere query entry-points` recognises their application by the entry points that they know. They see at once when one is missing.
- Acceptance criteria:
  - **Rule:** Without `--json`, `riviere query entry-points` prints the total, then an aligned row per entry point that ends with its domain.

    **Example:** A graph has 3 entry points and a use case.

    Given `.riviere/graph.json` contains this graph, written as the constant `exampleGraph` in `apps/cli/src/features/query/entrypoint/entry-points/entry-points.spec.ts`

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

    When running `riviere query entry-points`

    Then it prints this text and exits with 0

    ```text
    3 entry points

    UI      Place Order Form         ui
    API     POST /orders/:id/cancel  orders
    Custom  Update Tracking Cron     shipping
    ```
  - **Rule:** The total and the rows are the ones in the graph, in the order of the graph.

    **Example:** The graph of `ecommerce-demo-app` has 19 entry points.

    Given the file `.riviere/graph.json` of `ecommerce-demo-app`, as it was on 1 January 2027

    When running `node apps/cli/dist/bin.js query entry-points --graph ../ecommerce-demo-app/.riviere/graph.json`

    Then it prints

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
  - **Rule:** A graph without entry points results in a sentence instead of a list.

    **Example:** The only component of the graph is a use case.

    Given the graph

    ```json
    {
      "version": "1.0",
      "metadata": {
        "sources": [{ "repository": "https://github.com/org/repo" }],
        "domains": { "orders": { "description": "Order management", "systemType": "domain" } }
      },
      "components": [
        {
          "id": "orders:checkout:usecase:place-order",
          "type": "UseCase",
          "name": "place-order",
          "domain": "orders",
          "module": "checkout",
          "sourceLocation": { "repository": "https://github.com/org/repo", "filePath": "src/orders/handler.ts" }
        }
      ],
      "links": []
    }
    ```

    When running `riviere query entry-points`

    Then it only prints "No entry points found." and exits with 0.
  - **Rule:** A single entry point has a singular noun.

    **Example:** The only component of the graph is an API.

    Given the graph from the previous criterion, in which this API replaces the use case

    ```json
    {
      "id": "orders:checkout:api:place-order",
      "type": "API",
      "name": "POST /orders",
      "domain": "orders",
      "module": "checkout",
      "sourceLocation": { "repository": "https://github.com/org/repo", "filePath": "src/orders/handler.ts" },
      "apiType": "REST",
      "httpMethod": "POST",
      "path": "/orders"
    }
    ```

    When running `riviere query entry-points`

    Then it prints

    ```text
    1 entry point

    API  POST /orders  orders
    ```
  - **Rule:** The output with `--json` is identical to the output before the change, character by character.

    **Example:** `exampleGraph` is printed as JSON.

    Given `exampleGraph` from the first criterion

    When running `riviere query entry-points --json`

    Then it prints this single line

    ```json
    {"success":true,"data":{"entryPoints":[{"id":"ui:checkout:ui:place-order-form","type":"UI","name":"Place Order Form","domain":"ui","module":"checkout","route":"/checkout","sourceLocation":{"repository":"https://github.com/org/repo","filePath":"src/orders/handler.ts"}},{"id":"orders:checkout:api:cancel-order","type":"API","name":"POST /orders/:id/cancel","domain":"orders","module":"checkout","sourceLocation":{"repository":"https://github.com/org/repo","filePath":"src/orders/handler.ts"},"apiType":"REST","httpMethod":"POST","path":"/orders/:id/cancel"},{"id":"shipping:tracking:custom:update-tracking","type":"Custom","customTypeName":"cronJob","name":"Update Tracking Cron","domain":"shipping","module":"tracking","sourceLocation":{"repository":"https://github.com/org/repo","filePath":"src/orders/handler.ts"}}]},"warnings":[]}
    ```
  - **Rule:** A graph file that can't be loaded still results in the same line of JSON, whether `--json` is set or not.

    **Example:** The graph file doesn't exist.

    Given the folder `/tmp/shop` without a file `.riviere/graph.json`

    When running `riviere query entry-points --graph /tmp/shop/.riviere/graph.json`

    Then it prints this single line and exits with 0

    ```json
    {"success":false,"error":{"code":"GRAPH_NOT_FOUND","message":"Graph not found at /tmp/shop/.riviere/graph.json","suggestions":[]}}
    ```
  - **Rule:** The help text describes the list and shows an example that the command really prints.

    **Example:** Somebody reads the help of `entry-points`.

    Given `exampleGraph` from the first criterion

    When running `riviere query entry-points --help`

    Then the help text contains this block

    ```text
    Prints the number of entry points, then a row per entry point with its type, name and domain.

    Examples:
      $ riviere query entry-points
      $ riviere query entry-points --json

    Example output:
      3 entry points

      UI      Place Order Form         ui
      API     POST /orders/:id/cancel  orders
      Custom  Update Tracking Cron     shipping
    ```

    And the lines below "Example output:" are the same as the output of `riviere query entry-points` for `exampleGraph`, apart from the 2 spaces in front.
  - **Rule:** The reference page shows the example from the help text.

    **Example:** The reference page is generated again.

    Given the help text from the previous criterion

    When running `pnpm nx generate-docs riviere-cli`

    Then the section about `entry-points` in `apps/cli/docs/generated/cli-reference.md` ends with the 5 lines of the example in a separate `text` block

    And the sections about the other commands haven't changed

    And `apps/docs/reference/cli/cli-reference.md` is an exact copy of that file.
  - **Rule:** The command formats its output before the shared writer prints it.

    **Example:** The command doesn't print anything itself.

    Given `apps/cli/src/features/query/entrypoint/entry-points/entrypoint.ts`

    When reading the action of the command

    Then it passes the result of the query to `formatEntryPoints`

    And it passes the output of `formatEntryPoints` to `writeTextOutput`

    And it doesn't contain `console.log`

    And `pnpm nx role-check riviere-cli` passes.
  - **Rule:** The command uses the shared list code as it is.

    **Example:** The branch is compared with main.

    Given the branch of this deliverable

    When running `git diff --stat main -- apps/cli/src/infra packages apps/cli/package.json`

    Then it doesn't print anything.
- Verification:
  - `pnpm verify` passes. It includes the tests of `exampleGraph`, which are in section 3 of the dogfooding document. They replace the test that proves the silence without `--json`.
  - The maintainer runs `pnpm nx build riviere-cli` on the branch. Then they run `node apps/cli/dist/bin.js query entry-points --graph ../ecommerce-demo-app/.riviere/graph.json` and see the list from the second criterion. The folder `ecommerce-demo-app` has to be beside this repository.
  - `diff <(npx --yes --package=@living-architecture/riviere-cli@latest riviere query entry-points --json --graph ../ecommerce-demo-app/.riviere/graph.json) <(node apps/cli/dist/bin.js query entry-points --json --graph ../ecommerce-demo-app/.riviere/graph.json)` doesn't print anything. It compares the published version with the branch, so it has to run before the merge.
  - `pnpm nx serve docs` prints the address of the docs. The page "CLI reference" shows the example with aligned columns below the commands of `entry-points`.
  - The reviewers that the factory runs on the pull request approve it.
- Dependencies:
  - D1.1, because it brings the shared list, the writer and the change to the docs generator. Both deliverables also change `apps/cli/src/shell/cli.ts`.
- Out of scope:
  - The id of an entry point and the name of a custom type aren't in the list. `--json` returns both.
  - The other query commands keep their current output. They're probably needed later: `project-memory/ideas/readable-output-for-other-query-commands/idea.md`
  - A readable message about a graph file that can't be loaded is needed later: `project-memory/ideas/readable-output-for-other-query-commands/idea.md`
  - An automatic check of the list in `ecommerce-demo-app` isn't needed.
- Source refs:
  - PRD: sections 5, 6 and 7
  - Architecture: sections 2, 3 and 6
  - Dogfooding: section 3, "The list of entry points matches the graph before the merge"

## 3. Order of work

D1.1 comes first, because it contains the most uncertainty: the shared list, the changed docs generator and the first JSON that moves to the new code. The maintainer judges the format before they merge it. D1.2 begins straight after that merge.

Nothing can be built at the same time. Both deliverables change `apps/cli/src/shell/cli.ts` and the generated reference page, so 2 people would change the same files.

## 4. Open blockers

There aren't any open blockers.
