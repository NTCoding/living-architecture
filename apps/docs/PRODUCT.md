# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The same person tends to move through these audiences over time, as a first visit turns into regular use.

1. **The evaluator** arrives from the repository or from word of mouth. They need to know within a couple of minutes whether this helps with the system they already own.
2. **The adopter** has decided to try it and needs a graph out of a real codebase. They choose between AI-assisted extraction and the deterministic TypeScript path, then work through six steps.
3. **The returner** already uses Rivière. They need the exact shape of a schema field, a CLI command, an extraction predicate, or a library API.

## Product Purpose

The documentation site acts as both the front door and the manual for Living Architecture. It explains flow-based architecture and teaches extraction. It also provides the authoritative reference for the schema and the CLI. The extraction config and library API pages live there too.

Success means an evaluator understands the idea without installing anything. It also means an adopter can get from an empty repository to a validated graph by following the steps in order.

## Positioning

The site documents one idea its neighbouring tools can't claim: architecture captured as operational flow, not dependency. Extraction traces through non-components, so only component-to-component edges appear in the graph.

Determinism is the promise behind it. Where a codebase follows conventions, extraction stays repeatable rather than a one-off guess.

## Operating Context

- Navigation starts at Get Started. Extract and Visualize explain the workflow, while Reference keeps the lookups.
- **Extract** describes a six-step workflow that exists in two forms. The AI-assisted form leans on a coding assistant throughout, while the deterministic TypeScript form runs config-driven tooling for Step 3 alone. Both follow the same sequence: Understand, Define, Extract, Link, Enrich, Validate.
- **Visualize** documents Éclair one view at a time. Overview, Full Graph, Domain Map, Flows, Entities, Events, Compare, Domain Detail.
- **Reference** covers the Rivière schema and the library API. It also documents extraction config down to its rules and predicates. The CLI has its own pages too.
- Significant pages are generated from source rather than written by hand. The CLI reference and the extraction config schema are copied in during the build, as are the AI workflow step files. The source of truth for those pages lives in `apps/cli` and `packages/riviere-extract-config`, so editing the docs copy alone would be lost on the next build.
- Éclair is served from the same domain at `/eclair/`, so the marketing pages can send a reader straight into a live demo graph.

## Capabilities and Constraints

- VitePress static site, deployed at `living-architecture.dev`.
- The build depends on a copy step plus `scripts/validate-cli-refs.ts`, which guards against references to CLI content that no longer exists.
- Generated API pages are served from `/reference/api/generated/…`.
- Voice, as evidenced by the existing copy: direct and developer-to-developer, explaining a mechanism rather than selling a benefit. *(Inferred from current pages.)*
- Undecided: no versioning or per-release documentation is recorded, so the site documents one current version only.

## Brand Commitments

- The site presents Rivière as the brand for living architecture, while Éclair appears as the viewer.
- Global brand guidelines in `docs/brand/` are binding. They cover the logo and the colour palettes.
- Typography and the Phosphor icon system are specified in the same place.
- Open source is stated as a standing commitment: Apache 2.0, built in the open, forkable.
- Author attribution appears in the footer under Nick Tune. His Bluesky and LinkedIn profiles are linked there.

## Evidence on Hand

- A live Éclair demo reachable from the home page and the Visualize section.
- Real assets in `apps/docs/public/`: `eclair-hero.png`, `workflow-infographic.svg`, `logo.svg`, `og-preview.png`.
- The working documentation itself is the evidence for the workflows: the six-step extraction guides describe a process that exists in the CLI.
- No benchmarks, adoption figures, or customer stories are on hand. Don't invent any.

## Product Principles

1. **The idea before the tooling.** A reader should understand flow-based architecture before being asked to install anything. That's why the home page opens with the concept and a live demo.
2. **Explain the mechanism.** Claiming flow-based architecture is worthless without showing that non-components are transparent. The reason it matters has to be spelled out too.
3. **Generated pages stay generated.** Reference content is authored next to its code; the site assembles it. Hand-editing a generated page would create a second, drifting source of truth.
4. **Every claim ends somewhere clickable.** A page that describes a view should lead to that view. A page that describes a command should match what the command actually does.

## Accessibility & Inclusion

The site inherits the Living Architecture theme, which is built with accessibility in mind. WCAG AA compliance applies here too, matching the standard required for Éclair.
