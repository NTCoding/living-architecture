import type { PlanningDocumentType } from '@software-factory/planning-published-language'

const PHASE_12_CONNECTION_DETECTION_PROBLEM_DEFINITION = `# Problem Definition: Phase 12 · Connection Detection

## Problem statement

The extractor finds the components of a codebase, but not how they call each other. Without connections there is no flow to look at.

## Who is affected

Everybody who wants to see a flow without drawing it by hand.

## What happens today

An agent reads the code and writes the connections down. Two runs give two different graphs.

## Why the problem matters

Nobody trusts a graph that changes when the code doesn't.`

const PHASE_12_CONNECTION_DETECTION_SOLUTION_EXPLORATION = `# Solution Exploration: Phase 12 · Connection Detection

## Existing solutions

Call graph tools for JavaScript find about 91% of the calls. The missing 9% are calls that only exist at runtime.

## Candidate approaches

### Option A: analyse the whole program

Complete in theory. It's slow, and it still guesses at dynamic calls.

### Option B: follow declared types

It starts at the components and follows the types of constructor parameters.

## Selected product concept

Option B. Code with explicit types gives a complete graph, and everything else is reported.

## Risky assumptions

Teams are willing to declare the types of their dependencies.`

const PHASE_12_CONNECTION_DETECTION_PRD = `# PRD: Phase 12 · Connection Detection

## 1. Problem summary

Components without connections aren't a flow.

## 2. Product decision

The extractor follows method calls from one component to the next. Classes that aren't components stay invisible in the graph.

## 3. Product requirements

- A use case that calls a repository that calls an aggregate is connected to the aggregate.
- An event is connected to every handler that subscribes to it.
- A call that can't be resolved is reported with its file and its line.

## 4. Non-goals

Calls between repositories.

## 5. Success criteria

Two runs on the same commit give the same graph.`

const PHASE_12_CONNECTION_DETECTION_ARCHITECTURE = `# Technical Architecture: Phase 12 · Connection Detection

## Ownership and boundaries

\`riviere-extract-ts\` finds the connections. It uses the TypeScript compiler through ts-morph.

## Component design

- \`detectConnections\` starts at each component and walks through its calls.
- The walk stops at the next component, or at a class it has already seen.

\`\`\`text
PlaceOrder (use case)
  └─ OrderRepository        not a component, so it isn't shown
       └─ Order.place()     connected to PlaceOrder
\`\`\`

## Decisions

An interface with more than one implementation is reported as unresolved. The extractor never guesses.`

const PHASE_12_CONNECTION_DETECTION_DOGFOODING = `# Dogfooding Plan: Phase 12 · Connection Detection

## What dogfooding exists today

The demo application has 42 components and a graph that was written by hand.

## What new dogfooding to add

### The detected graph matches the one written by hand

CI compares both. Each difference is either a bug or a mistake in the old graph.

## Blockers

There aren't any.`

const PHASE_12_CONNECTION_DETECTION_DELIVERY = `# Delivery Plan: Phase 12 · Connection Detection

### M1: Calls become connections

#### D1.1: Trace calls between handlers (#380)

- Issue: #380

#### D1.2: Trace calls through ports (#381)

- Issue: #381

### M2: Nothing goes missing silently

#### D2.1: Report calls nobody resolves (#382)

- Issue: #382`

const PHASE_11_METADATA_EXTRACTION_PROBLEM_DEFINITION = `# Problem Definition: Phase 11 · Metadata Extraction

## Problem statement

The extractor knows that a class is an API, but not its method or its path. Those fields are required, so the graph is invalid.

## Who is affected

Teams that run the extractor of phase 10 on their own code.

## What happens today

People add the missing fields by hand after each run.

## Why the problem matters

A graph that needs work by hand after each run can't be made in CI.`

const PHASE_11_METADATA_EXTRACTION_SOLUTION_EXPLORATION = `# Solution Exploration: Phase 11 · Metadata Extraction

## Existing solutions

- **OpenAPI generators** read decorators. They only know HTTP.
- **JSDoc tags** are easy to add. They repeat what the code says, and they go out of date.

## Candidate approaches

### Option A: ask for annotations

Every team has to annotate its code first.

### Option B: read the code that the runtime reads

The path of a route is taken from the route itself.

## Selected product concept

Option B. What the runtime uses can't be out of date.`

const PHASE_11_METADATA_EXTRACTION_PRD = `# PRD: Phase 11 · Metadata Extraction

## 1. Problem summary

Extracted components lack the fields that the schema requires.

## 2. Product decision

The configuration says where each field comes from, such as a decorator, a property or a type.

## 3. Product requirements

- An API has its type, its HTTP method and its path.
- An event has its name, and a handler has the events that it subscribes to.
- A missing field stops the extraction. The message names the file and the field.

## 4. Non-goals

Connections between components. They come in phase 12.

## 5. Success criteria

The demo application gives a valid graph without work by hand.`

const PHASE_11_METADATA_EXTRACTION_ARCHITECTURE = `# Technical Architecture: Phase 11 · Metadata Extraction

## Ownership and boundaries

\`riviere-extract-config\` describes the rules. \`riviere-extract-ts\` applies them to the code.

## Component design

- An extraction rule names its source: \`fromDecoratorArg\`, \`fromProperty\` or \`fromType\`.
- \`enrichDraftComponents\` runs all rules of a component and collects what is missing.

## Decisions

The rules are a closed list. A new source needs a new version of the schema.`

const PHASE_11_METADATA_EXTRACTION_DOGFOODING = `# Dogfooding Plan: Phase 11 · Metadata Extraction

## What dogfooding exists today

CI extracts the components of the demo application and checks their number.

## What new dogfooding to add

### The graph is valid

CI checks the extracted graph against the schema, and compares 5 components field by field.

## Blockers

There aren't any.`

const PHASE_11_METADATA_EXTRACTION_DELIVERY = `# Delivery Plan: Phase 11 · Metadata Extraction

### M1: Extracted components are valid

#### D1.1: Extract component metadata (#350)

- Issue: #350

#### D1.2: Extract custom properties (#351)

- Issue: #351`

const PHASE_10_TYPESCRIPT_EXTRACTION_PROBLEM_DEFINITION = `# Problem Definition: Phase 10 · TypeScript Extraction

## Problem statement

An agent reads the code to find its components. It takes minutes, costs money and gives a different answer each time.

## Who is affected

Teams that want a graph of their architecture in every pull request.

## What happens today

The graph is made once by hand with an agent. After a month it no longer matches the code.

## Why the problem matters

Documentation that is wrong is worse than none.`

const PHASE_10_TYPESCRIPT_EXTRACTION_SOLUTION_EXPLORATION = `# Solution Exploration: Phase 10 · TypeScript Extraction

## Existing solutions

- **ts-morph** reads TypeScript and resolves types. It's maintained and well known.
- **Tree-sitter** is faster, but it doesn't know types.

## Candidate approaches

### Option A: fixed conventions

A class that ends in \`Controller\` is an API. Nothing to configure, and wrong for most codebases.

### Option B: rules in a configuration

Each codebase says what its components look like.

## Selected product concept

Option B, with a ready-made configuration for our own conventions.`

const PHASE_10_TYPESCRIPT_EXTRACTION_PRD = `# PRD: Phase 10 · TypeScript Extraction

## 1. Problem summary

Finding components with an agent is slow and never gives the same answer twice.

## 2. Product decision

\`riviere extract\` finds the components with rules. It uses no agent and no network.

## 3. Product requirements

- A rule finds classes, methods or functions by name, folder, decorator or type.
- Each part of the code has its own rules.
- A mistake in the configuration is reported before the extraction starts.

## 4. Non-goals

- Fields of components. They come in phase 11.
- Connections. They come in phase 12.

## 5. Success criteria

The demo application is extracted in less than 5 seconds.`

const PHASE_10_TYPESCRIPT_EXTRACTION_ARCHITECTURE = `# Technical Architecture: Phase 10 · TypeScript Extraction

## Ownership and boundaries

\`riviere-extract-ts\` is the first extractor. Another language gets its own package and uses the same configuration.

## Component design

- \`extractDraftComponents\` goes through the source files and applies the rules.
- A draft component has a type, a name and a place in the code. Nothing else.

## Decisions

The configuration is JSON or YAML with a schema, so that an editor can check it.`

const PHASE_10_TYPESCRIPT_EXTRACTION_DOGFOODING = `# Dogfooding Plan: Phase 10 · TypeScript Extraction

## What dogfooding exists today

There isn't any. This is the first extractor.

## What new dogfooding to add

### Extract the demo application in CI

The number of components of each type has to match the list in the repository of the demo application.

## Blockers

The demo application needs a configuration file.`

const PHASE_10_TYPESCRIPT_EXTRACTION_DELIVERY = `# Delivery Plan: Phase 10 · TypeScript Extraction

### M1: Components come from the code

#### D1.1: Read a TypeScript project (#320)

- Issue: #320

#### D1.2: Extract draft components (#321)

- Issue: #321`

/** @riviere-role data-access-storage */
export function canonicalDocumentsOfShippedEpics(): Readonly<
  Record<string, Partial<Readonly<Record<PlanningDocumentType, string>>>>
> {
  return {
    'phase-12-connection-detection': {
      'problem-definition': PHASE_12_CONNECTION_DETECTION_PROBLEM_DEFINITION,
      'solution-exploration': PHASE_12_CONNECTION_DETECTION_SOLUTION_EXPLORATION,
      prd: PHASE_12_CONNECTION_DETECTION_PRD,
      architecture: PHASE_12_CONNECTION_DETECTION_ARCHITECTURE,
      dogfooding: PHASE_12_CONNECTION_DETECTION_DOGFOODING,
      delivery: PHASE_12_CONNECTION_DETECTION_DELIVERY,
    },
    'phase-11-metadata-extraction': {
      'problem-definition': PHASE_11_METADATA_EXTRACTION_PROBLEM_DEFINITION,
      'solution-exploration': PHASE_11_METADATA_EXTRACTION_SOLUTION_EXPLORATION,
      prd: PHASE_11_METADATA_EXTRACTION_PRD,
      architecture: PHASE_11_METADATA_EXTRACTION_ARCHITECTURE,
      dogfooding: PHASE_11_METADATA_EXTRACTION_DOGFOODING,
      delivery: PHASE_11_METADATA_EXTRACTION_DELIVERY,
    },
    'phase-10-typescript-extraction': {
      'problem-definition': PHASE_10_TYPESCRIPT_EXTRACTION_PROBLEM_DEFINITION,
      'solution-exploration': PHASE_10_TYPESCRIPT_EXTRACTION_SOLUTION_EXPLORATION,
      prd: PHASE_10_TYPESCRIPT_EXTRACTION_PRD,
      architecture: PHASE_10_TYPESCRIPT_EXTRACTION_ARCHITECTURE,
      dogfooding: PHASE_10_TYPESCRIPT_EXTRACTION_DOGFOODING,
      delivery: PHASE_10_TYPESCRIPT_EXTRACTION_DELIVERY,
    },
  }
}
