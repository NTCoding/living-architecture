# Factory map

The factory is everything in this repository that shapes the code before a person merges it. This map lists its parts. It shows where each part is defined and how to verify a change to it.

The map isn't proof that something is enforced. Read the source files of a part before you draw a conclusion or propose a change.

## Principles

- An automated check is better than an instruction, as long as the rule can be expressed accurately.
- Tests prove behaviour. Lint rules and roles prove structure.
- Documentation explains the intent. The source files and the checks decide what is enforced.
- Agents judge what a check can't decide.
- A hook or a CI job only decides when a check runs. It never replaces the check.

## How the parts fit together

```text
idea
  -> planning on the factory page
       stage files -> prompts -> connected agent -> checks on the answer
  -> GitHub issue for each deliverable
  -> implementation workflow
       plan -> code -> commit gate
                         -> lint rules
                         -> role enforcement
                         -> tests and coverage
                         -> generated documentation
       -> pull request -> CI gate and external scanners
       -> review cycle with review agents and CodeRabbit
  -> a person reviews and merges
```

A part near the top is cheaper to act on than a part near the bottom. A mistake in a planning document is copied into the issue, then into the code.

## Planning

The person plans an epic on the factory's page. The connected agent writes the questions and the documents. Code checks every answer before it's saved.

| What | Where |
| --- | --- |
| The rules for every stage | `tools/software-factory-v1/planning-stages/shared-rules.md` |
| The rules for questions | `tools/software-factory-v1/planning-stages/interviewing.md` |
| The rules for comments | `tools/software-factory-v1/planning-stages/comment-replies.md` |
| The rules of one stage | the other files in `tools/software-factory-v1/planning-stages/` |
| The prompts that contain those rules | `tools/software-factory-v1/scripts/stage-prompts.ts` |
| The checks on questions | `tools/software-factory-v1/scripts/model-stage-writing.ts` |
| The checks on documents | `tools/software-factory-v1/scripts/stage-draft-acceptance.ts` |
| The order of the stages | `tools/software-factory-v1/packages/planning/domain-model/src/domain/planning-progress.ts` |
| How an agent connects and works | `tools/software-factory-v1/skills/connect-to-factory/SKILL.md` |
| The architects and reviewers of component designs | `tools/software-factory-v1/agents/` |

A stage file guides the agent. Only the checks can refuse an answer.

Verify a change with:

- `pnpm factory:scripts:test`
- `pnpm factory:e2e`

## Task creation

The connected agent writes one GitHub issue for each deliverable of the approved delivery plan. The factory checks the issue, then creates it on GitHub.

| What | Where |
| --- | --- |
| The rules for an issue | `tools/software-factory-v1/planning-stages/task-creation.md` |
| The prompt | `tools/software-factory-v1/scripts/issue-prompt.ts` |
| The checks on the issue | `tools/software-factory-v1/scripts/issue-acceptance.ts` |
| How a delivery plan is read | `tools/software-factory-v1/packages/planning/domain-model/src/domain/delivery-plan.ts` |

Verify a change with `pnpm factory:scripts:test`.

## Implementation workflow

The workflow takes an issue to a pull request that's ready for a person. The order of the steps is fixed in code, so an agent can't skip one.

| What | Where |
| --- | --- |
| The steps and their order | `packages/dev-workflow-v3/domain-model/src/domain/workflow/software-factory-workflow.ts` |
| The brief of the planner | `packages/dev-workflow-v3/domain-model/src/domain/agents/planner.ts` |
| The brief of the implementer | `packages/dev-workflow-v3/domain-model/src/domain/agents/implementer.ts` |
| The brief of each reviewer | `packages/dev-workflow-v3/domain-model/src/domain/agents/reviewer.ts` |
| The brief of the pull request writer | `packages/dev-workflow-v3/domain-model/src/domain/agents/pull-request-writer.ts` |
| The limit on review cycles | `packages/dev-workflow-v3/domain-model/src/domain/review-cycle-limit.ts` |
| The adapters for Git, for GitHub or for the workflow engine | `packages/dev-workflow-v3/use-cases/src/features/implementation/adapters/` |
| The commands and the agents' workspace | `tools/dev-workflow-v3/` |

The brief guides an agent. The planner and the reviewers can't write a file, because their workspace is read-only. The brief of the implementer forbids it to push or to open a pull request. The workflow does that.

Verify a change with:

- `pnpm exec nx run-many -t test -p '@living-architecture/dev-workflow-v3*'`
- `pnpm run verify`

## Commit gate

| What | Where |
| --- | --- |
| The checks before a commit | `.husky/pre-commit` |
| The check on the commit message | `.husky/commit-msg` |
| What `verify` runs | `package.json` |
| How the targets depend on each other | `nx.json` |

The gate runs `pnpm run verify`. That covers:

- the Markdown lint
- both role checks
- the build
- the lint rules
- the types
- the tests
- the generated documentation
- the search for dead code

## CI gate

| What | Where |
| --- | --- |
| The checks on a pull request | `.github/workflows/ci.yml` |
| The check on its title | `.github/workflows/pr-title.yml` |
| The architecture diff | `.github/workflows/pr-architecture-review.yml` |
| Security scanners | `.github/workflows/codeql.yml` and `.github/workflows/semgrep.yml` |
| Lint and role failures over time | `.github/workflows/agent-efficiency-report.yml` |

CI runs the Nx targets of the projects that the pull request affects. It also sends the results to SonarCloud, whose quality gate can fail the pull request.

## Lint rules

| What | Where |
| --- | --- |
| The rules for the whole repository | `eslint.config.mjs` |
| The rule about generic words | `.eslint-rules/no-generic-names.js` |
| The rules for extraction conventions | `packages/riviere-extract-conventions/published-language/src/published-language/eslint-plugin/` |

- A selector in `no-restricted-syntax` can refuse one exact code pattern.
- A custom rule fits when one selector isn't enough. It can compare a class with the file it's in, for example.
- The test of a custom rule contains accepted and rejected examples.

ESLint looks at one file at a time. Role enforcement looks at the location of a file and at its imports.

Verify a change with:

- `pnpm exec nx affected -t lint --verbose`
- `pnpm exec nx test riviere-extract-conventions-published-language`

## Role enforcement

Every exported declaration in an enforced package has a role. The role check compares the declaration with the contract of that role. It also checks folders and imports.

| What | Where |
| --- | --- |
| The roles and their contracts | `.riviere/roles.ts` |
| The folders and imports that are allowed in each package | `.riviere/role-enforcement.config.ts` |
| How to choose a role | `.riviere/role-selection-guide.md` |
| What each role means | `.riviere/role-definitions/` |
| Combinations of roles that work well | `.riviere/canonical-role-configurations.md` |
| The same files for the factory's own packages | `tools/software-factory-v1/.riviere/` |
| The check itself | `packages/riviere-role-enforcement/domain-model/role-enforcement-plugin.mjs` |
| The language of the configuration | `packages/riviere-role-enforcement/domain-model/src/domain/role-enforcement-builder.ts` |

This is what a role can enforce:

- the kinds of declaration that may have the role
- the number of public methods
- the roles of its input and output
- the roles it must not depend on
- a private member that every class with the role needs
- a written reason for the choice
- a list of approved instances

A contract looks like this:

```typescript
role('command-use-case', {
  targets: ['class', 'function'],
  allowedInputs: ['command-use-case-input'],
  allowedOutputs: ['command-use-case-result'],
  forbiddenDependencies: ['command-use-case'],
  minPublicMethods: 1,
  maxPublicMethods: 1,
})
```

### Does the role fit the code?

A declaration can pass the role check and still have the incorrect role. Work through these questions when you analyse one:

1. Is it a concept of the domain? It may only format or translate something for one consumer.
2. Does it satisfy the behaviour that the role definition describes? The folder and the kind of declaration don't prove that.
3. Does it still fit when you compare it with a genuine example of the same role?
4. Can a contract be extended so that the misuse is refused next time?

Verify a change with:

- `pnpm role-check` for the repository
- `pnpm exec nx run @living-architecture/source:software-factory-role-check` for the factory's own packages
- `pnpm exec nx test riviere-role-enforcement-domain-model` for the check itself

## Éclair's imports

Éclair is outside the role enforcement. `.dependency-cruiser.frontend.mjs` checks its imports instead. Verify a change with `pnpm depcruise:eclair`.

## Architecture documents

| What | Where |
| --- | --- |
| What each folder is responsible for | `docs/architecture/adr/ADR-002-allowed-folder-structures.md` |
| The design of the system | `docs/architecture/overview.md` |
| The current domain model, generated from the code | `docs/architecture/ddd/domain-guide.md` |
| The terms of the domain | `docs/architecture/domain-terminology/contextive/definitions.glossary.yml` |
| Lessons from earlier designs | `project-memory/architecture/memories/` |

ADR-002 describes the intent. `.riviere/role-enforcement.config.ts` enforces the part that a check can decide, so change both of them together. A review agent judges the rest.

Verify a change with `pnpm lint:md`.

## Tests and coverage

Every project has a `vitest.config.mts` or a `vitest.config.ts`. It decides which tests run and which files count towards the coverage. The threshold is 100 per cent. The rules for writing a test are in `docs/conventions/testing.md`.

Verify a change with `pnpm exec nx affected -t test --verbose`.

## Generated documentation

A script generates the reference documentation from the source code. The target `check-generated-docs` generates it again and fails when the result is different from the committed files. The source code is the truth, so never edit a generated file.

Verify a change with `pnpm exec nx affected -t check-generated-docs --verbose`.

## Reviews

| What | Where |
| --- | --- |
| The reviewers in the implementation workflow | `packages/dev-workflow-v3/domain-model/src/domain/agents/reviewer.ts` |
| The reviewers in a Claude Code session | `.claude/agents/` |
| CodeRabbit's settings and the documents it reads | `.coderabbit.yaml` |
| The rules for code | `docs/conventions/software-design.md` |
| The standard patterns | `docs/conventions/standard-patterns.md` |
| The forbidden patterns | `docs/conventions/anti-patterns.md` |
| Lessons from earlier review comments | `docs/conventions/review-feedback-checks.md` |

A reviewer judges what a check can't decide. When a reviewer keeps finding the same problem, turn it into a check.

A brief can't be proven with a test. Let the reviewer review the code that caused the problem, then see whether it finds it.

## Improving the factory

`tools/software-factory-v1/skills/optimize-factory/SKILL.md` turns a mistake into a GitHub issue that changes the factory. Those issues have the labels `factory` and `factory optimization`.

Update this map when a part is added, removed or connected in another way.
