import type { PlanningDocumentType } from '@software-factory/planning-published-language'

const ROLE_CHECK_INCREMENTAL_CACHE_PROBLEM_DEFINITION = `# Problem Definition: Role Check Incremental Cache

## Problem statement

The role check reads every package on each run, also the ones that nobody changed. On this repository that takes 48 seconds.

## Who is affected

- Developers, who wait for it before each commit.
- Agents, which run it 10 to 20 times for one ticket.

## What happens today

People skip the check locally and find the mistakes in CI, 12 minutes later.

## Why the problem matters

An agent spends about 10 minutes of each ticket on this one check.

## Out of scope

Making a single package faster. One package takes less than 2 seconds.`

const ROLE_CHECK_INCREMENTAL_CACHE_SOLUTION_EXPLORATION = `# Solution Exploration: Role Check Incremental Cache

## Existing solutions

- **Nx** can cache the whole target. One changed file then checks all packages again.
- **ESLint** caches by file. The role check needs a whole package, because it follows imports.

## Candidate approaches

### Option A: cache by file

The smallest unit. A changed import in one file can break another one, so the results would be wrong.

### Option B: cache by package

One hash for each package. It's correct as long as the hash includes the role configuration.

## Selected product concept

Option B, switched on by default. \`--no-cache\` switches it off.

## Risky assumptions

Most commits change 1 or 2 packages. In the last 200 commits that was true for 87%.`

const ROLE_CHECK_INCREMENTAL_CACHE_PRD = `# PRD: Role Check Incremental Cache

## 1. Problem summary

The role check takes 48 seconds, whatever changed.

## 2. Product decision

The role check remembers the result of each package. It skips a package whose files didn't change.

## 3. Product requirements

- A second run without changes takes less than 3 seconds.
- A change in one package checks that package only.
- A change in the role configuration checks every package again.
- The output says how many packages were skipped.

## 4. Non-goals

Sharing the cache between computers.

## 5. Success criteria

The check before a commit takes less than 5 seconds for 8 out of 10 commits.`

const ROLE_CHECK_INCREMENTAL_CACHE_ARCHITECTURE = `# Technical Architecture: Role Check Incremental Cache

## Ownership and boundaries

\`riviere-role-enforcement\` owns the cache. No other package reads it.

## Component design

- \`PackageFingerprint\` is a value object. It contains the hash of a package.
- \`RoleEnforcementProject\` decides which packages have to be checked.
- \`FingerprintStore\` reads and writes \`.nx/role-check/fingerprints.json\`.

\`\`\`text
RunRoleEnforcement
  ├─ FingerprintStore.load()
  ├─ RoleEnforcementProject.execute(fingerprints)
  └─ FingerprintStore.save()
\`\`\`

## Rejected options

A cache in \`node_modules\`. It disappears with every install.

## Task generation consequences

The hash comes first. Everything else needs it.`

const ROLE_CHECK_INCREMENTAL_CACHE_DOGFOODING = `# Dogfooding Plan: Role Check Incremental Cache

## What dogfooding exists today

This repository runs the role check on its own 13 packages, locally and in CI.

## What new dogfooding to add

### The second run is fast

CI runs the check twice. The second run has to skip all packages and take less than 3 seconds.

### A wrong result is never reused

CI breaks a role in one package on purpose. The check has to fail, although a stored result exists.

## Blockers

There aren't any.`

const ROLE_CHECK_INCREMENTAL_CACHE_DELIVERY = `# Delivery Plan: Role Check Incremental Cache

### M1: Unchanged packages are skipped

#### D1.1: Hash the source files of a package (#511)

- Dependencies: None

#### D1.2: Store the result of a role check by hash (#512)

- Dependencies: D1.1

#### D1.3: Skip a package whose hash did not change (#513)

- Dependencies: D1.1 and D1.2

### M2: The cache can be trusted

#### D2.1: Drop stored results when the role configuration changes (#514)

- Dependencies: D1.2

#### D2.2: Report how many packages were skipped (#515)

- Dependencies: D1.3

#### D2.3: Run the cache in CI (#516)

- Dependencies: D2.1 and D2.2`

const RIVIERE_EXTRACTION_WORKFLOWS_V1_PROBLEM_DEFINITION = `# Problem Definition: Extraction Workflows V1

## Problem statement

Somebody who wants to rebuild a graph has to run 4 commands in the right order. Each project writes its own script for it.

## Who is affected

Teams that have made their first graph and want to keep it up to date in CI.

## What happens today

- \`riviere extract\`, \`link\`, \`validate\` and \`write\` run one after another.
- A failure in the third command leaves half a graph behind.

## Why the problem matters

Rivière feels like a toy when every team has to write its own script before it works in CI.

## Out of scope

Running other tools as part of a workflow.`

const RIVIERE_EXTRACTION_WORKFLOWS_V1_SOLUTION_EXPLORATION = `# Solution Exploration: Extraction Workflows V1

## Existing solutions

- **GitHub Actions** describes steps in YAML. It only works on GitHub.
- **Nx** knows the order of tasks, but not what a graph is.

## Candidate approaches

### Option A: a workflow file and one command

\`riviere run nightly\` reads \`.riviere/workflows/nightly.yaml\` and runs its stages.

### Option B: fixed presets

Nothing to configure. Most codebases need at least one exception.

## Selected product concept

Option A. The file is small, and it's reviewed like any other code.

## Risky assumptions

4 stages are enough: extract, link, validate and write.`

const RIVIERE_EXTRACTION_WORKFLOWS_V1_PRD = `# PRD: Extraction Workflows V1

## 1. Problem summary

Rebuilding a graph takes 4 commands and a script of your own.

## 2. Product decision

One command runs a named workflow. It writes the graph only when every stage has succeeded.

## 3. Product requirements

- \`riviere run <name>\` runs the workflow with that name.
- An invalid workflow stops before the first stage.
- A failed stage leaves the old graph as it was.
- Each stage writes a line to the log when it starts and when it ends.

## 4. Non-goals

- Stages that run at the same time.
- Commands of other tools.

## 5. Success criteria

The demo application replaces its own script with one workflow.`

const RIVIERE_EXTRACTION_WORKFLOWS_V1_ARCHITECTURE = `# Technical Architecture: Extraction Workflows V1

## Ownership and boundaries

\`riviere-extract-ts\` owns the workflow. \`riviere-builder\` still owns what a valid graph is.

## Component design

- \`RiviereProject\` is the aggregate. It contains the graph and runs the stages.
- \`Workflow\` is a list of stages that is checked when it's loaded.
- \`RunWorkflow\` is the use case. It loads the project, rebuilds the graph and saves it once.

\`\`\`text
RunWorkflow
  ├─ RiviereProjectRepository.load(name)
  ├─ RiviereProject.rebuildGraph()
  └─ RiviereProjectRepository.save(project)
\`\`\`

## What it replaces

\`ExtractionProject\` goes away. \`RiviereProject\` takes over all of its work.`

const RIVIERE_EXTRACTION_WORKFLOWS_V1_DOGFOODING = `# Dogfooding Plan: Extraction Workflows V1

## What dogfooding exists today

The demo application calls a script with 4 commands in CI.

## What new dogfooding to add

### The demo application uses a workflow

The script is replaced by \`riviere run demo\`. The graph has to stay the same.

### A failing stage leaves the graph alone

CI runs a workflow with a broken link stage. The graph on disk mustn't change.

## Blockers

The demo application needs the CLI that this epic releases.`

const RIVIERE_EXTRACTION_WORKFLOWS_V1_DELIVERY = `# Delivery Plan: Extraction Workflows V1

### M1: Retire ExtractionProject

#### D1.1: Introduce the approved extraction model (#405)

- Dependencies: None

#### D1.2: Replace ExtractionProject with RiviereProject (#407)

- Dependencies: D1.1

### M2: One command runs a workflow

#### D2.1: Load a named workflow as RiviereProject (#409)

- Dependencies: D1.1

#### D2.2: Emit structured run logs (#410)

- Dependencies: D1.1

#### D2.3: Persist workflow snapshot checkpoints (#411)

- Dependencies: D1.1

#### D2.4: Reject invalid workflows (#412)

- Dependencies: D1.1`

const PR_ARCHITECTURE_DIFF_SUMMARIES_PROBLEM_DEFINITION = `# Problem Definition: PR Architecture Diff Summaries

## Problem statement

A reviewer sees which lines a pull request changes, but not which flows. A new call between two subdomains looks like any other import.

## Who is affected

Everybody who reviews pull requests in a codebase with more than one subdomain.

## What happens today

The reviewer opens the files and rebuilds the flow in their head. Big changes are approved after a quick look.

## Why the problem matters

In the last quarter, 3 unwanted dependencies were found weeks after they were merged.`

const PR_ARCHITECTURE_DIFF_SUMMARIES_SOLUTION_EXPLORATION = `# Solution Exploration: PR Architecture Diff Summaries

## Existing solutions

- **CodeRabbit** writes a summary in words. It doesn't know the architecture.
- **dependency-cruiser** draws imports. An import isn't a flow.

## Candidate approaches

### Option A: a picture in the pull request

Nice to look at, and unreadable above 20 components.

### Option B: a short list of changed flows

It fits in a comment, and a reviewer can search it.

## Selected product concept

Option B, with a link to the picture in Éclair.`

const PR_ARCHITECTURE_DIFF_SUMMARIES_PRD = `# PRD: PR Architecture Diff Summaries

## 1. Problem summary

A pull request doesn't show which flows it changes.

## 2. Product decision

A GitHub Action compares the graph of the branch with the graph of \`main\`. It writes one comment with the difference.

## 3. Product requirements

- The comment lists new, changed and removed components for each subdomain.
- A new call between two subdomains comes first.
- The same comment is updated after each push.
- A pull request without a difference gets no comment.

## 4. Success criteria

A reviewer knows within 10 seconds whether the architecture changes.`

const PR_ARCHITECTURE_DIFF_SUMMARIES_ARCHITECTURE = `# Technical Architecture: PR Architecture Diff Summaries

## Ownership and boundaries

\`living-documentation\` compares two graphs. The GitHub Action only runs the command and posts the text.

## Component design

- \`GeneratePullRequestArchitectureDiff\` is the query. It returns Markdown.
- \`extractArchitecture\` reads the graph of one commit.

## Decisions

The workflow runs the code of \`main\`, not the code of the pull request. A pull request from a stranger can't change what runs.`

const PR_ARCHITECTURE_DIFF_SUMMARIES_DOGFOODING = `# Dogfooding Plan: PR Architecture Diff Summaries

## What dogfooding exists today

There isn't any. The command has only been run by hand.

## What new dogfooding to add

### Every pull request of this repository gets the comment

The action runs on each pull request. The first 10 comments are compared with the code by hand.

## Blockers

The action needs permission to write comments.`

const PR_ARCHITECTURE_DIFF_SUMMARIES_DELIVERY = `# Delivery Plan: PR Architecture Diff Summaries

### M1: A reviewer sees the changed flows

#### D1.1: Automated PR comments showing flow-level changes (#425)

- Dependencies: None`

/** @riviere-role data-access-storage */
export function canonicalDocumentsOfPlannedEpics(): Readonly<
  Record<string, Partial<Readonly<Record<PlanningDocumentType, string>>>>
> {
  return {
    'role-check-incremental-cache': {
      'problem-definition': ROLE_CHECK_INCREMENTAL_CACHE_PROBLEM_DEFINITION,
      'solution-exploration': ROLE_CHECK_INCREMENTAL_CACHE_SOLUTION_EXPLORATION,
      prd: ROLE_CHECK_INCREMENTAL_CACHE_PRD,
      architecture: ROLE_CHECK_INCREMENTAL_CACHE_ARCHITECTURE,
      dogfooding: ROLE_CHECK_INCREMENTAL_CACHE_DOGFOODING,
      delivery: ROLE_CHECK_INCREMENTAL_CACHE_DELIVERY,
    },
    'riviere-extraction-workflows-v1': {
      'problem-definition': RIVIERE_EXTRACTION_WORKFLOWS_V1_PROBLEM_DEFINITION,
      'solution-exploration': RIVIERE_EXTRACTION_WORKFLOWS_V1_SOLUTION_EXPLORATION,
      prd: RIVIERE_EXTRACTION_WORKFLOWS_V1_PRD,
      architecture: RIVIERE_EXTRACTION_WORKFLOWS_V1_ARCHITECTURE,
      dogfooding: RIVIERE_EXTRACTION_WORKFLOWS_V1_DOGFOODING,
      delivery: RIVIERE_EXTRACTION_WORKFLOWS_V1_DELIVERY,
    },
    'pr-architecture-diff-summaries': {
      'problem-definition': PR_ARCHITECTURE_DIFF_SUMMARIES_PROBLEM_DEFINITION,
      'solution-exploration': PR_ARCHITECTURE_DIFF_SUMMARIES_SOLUTION_EXPLORATION,
      prd: PR_ARCHITECTURE_DIFF_SUMMARIES_PRD,
      architecture: PR_ARCHITECTURE_DIFF_SUMMARIES_ARCHITECTURE,
      dogfooding: PR_ARCHITECTURE_DIFF_SUMMARIES_DOGFOODING,
      delivery: PR_ARCHITECTURE_DIFF_SUMMARIES_DELIVERY,
    },
  }
}
