# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The primary user is a developer or tech lead who has become responsible for a system of one or many codebases. Usually they don't yet know how that system works. They arrive in one of a few recurring situations:

- A new joiner in their first weeks, who needs to understand the system well enough to change it.
- An engineer inheriting a legacy estate, where the original authors have moved on.
- A reviewer judging a change to a flow they don't own, who needs to see what that change would touch.

Their job is to follow a complete operation from end to end. It starts at a UI action and passes through APIs and use cases. From there it continues into domain operations before leaving as events that other services handle.

A secondary audience is the person who maintains or documents the architecture. They need to show others how the system hangs together, often during onboarding or an architecture review.

## Product Purpose

Éclair renders a Rivière graph as an interactive view of software architecture. Anyone can trace a complete end-to-end flow without asking a colleague.

Success means a person who has never seen the codebase can answer "how does placing an order work?" from the graph alone.

## Positioning

Éclair shows operational flow rather than technical dependency. The claim rests on one mechanism: extraction traces through non-components, so only component-to-component edges reach the graph. A call chain of `UseCase → Repository → Order.begin()` appears as `UseCase → Order`. A dependency graph couldn't truthfully show that.

The reliability of the view comes from determinism. The graph is constructed first, so every visualisation derives from that construction rather than being inferred at display time.

## Operating Context

- The Rivière schema JSON gets produced elsewhere, then loaded into Éclair. It could come from AI-assisted CLI extraction, from deterministic config-based extraction, from the builder library, or from a hand-written file. Éclair reads a graph; it doesn't extract one.
- A demo graph is reachable with `?demo=true`, which is how most first-time visitors will meet the product.
- It gets used during onboarding and architecture review. The same view helps when planning a change that crosses domain boundaries, or when finding out where a published event is handled.
- The person works in a browser beside their editor. Because the canvas has to explain the flow on its own, the surrounding interface needs to stay quiet.

## Capabilities and Constraints

The confirmed views all live under `apps/eclair/src/features/`. There's a full graph with domain and type filters, plus a domain map whose detail view breaks a domain down into its components. Every feature area gets a view of its own. A comparison view loads two graphs and presents the changes to nodes and connections as a diff. An empty state appears before any graph loads.

- Tracing a flow across domains and filtering the graph by domain.
- Export of the graph to an image.
- Not yet available: search over component identifiers. A `GraphSearch` component exists, although no view wires it in.
- Reads the Rivière graph contract from `@living-architecture/riviere-schema-published-language` and queries it through `@living-architecture/riviere-builder-domain-model`.
- Language agnostic, because the schema is. Éclair doesn't know anything about TypeScript, Java, or any other source language.
- Undecided: whether a graph can be loaded from a URL or only from a local file isn't recorded here.

## Brand Commitments

- The product is called Éclair. It belongs to the Living Architecture family alongside Rivière (schema, CLI, libraries).
- Global brand guidelines in `docs/brand/` are binding. They cover the logo, the colour palettes, the typography, plus the Phosphor icon system.
- The three themes are an existing commitment, documented in `apps/eclair/docs/brand/themes.md`. Circuit takes its cues from GitHub. Voltage is the dark theme, while Stream is the light default. Their appearance belongs in DESIGN.md, not here.
- Apache 2.0, developed in the open at `github.com/ntcoding/living-architecture`.

## Evidence on Hand

- A real demo graph at `/eclair/?demo=true`, served from the same domain as the documentation site.
- Screenshot fixtures under `apps/eclair/src/shell/__screenshots__/`.
- Éclair design system in `apps/eclair/docs/brand/`.
- No user research, usage numbers, testimonials, or customer quotes are on hand. Don't invent any.

## Product Principles

1. **Determinism builds trust.** A graph that's constructed first gives the reader something reliable to reason about, because every visualisation derived from it inherits that reliability. Anything inferred at display time would weaken the whole view.
2. **Flow first, structure second.** The question being answered is "how does this operation travel?", never "what imports what?".
3. **Answer in the graph.** If a reader has to leave the visualisation to understand the flow, the view has failed at its job.
4. **Understandable by anyone, not just the author.** The person reading the graph may be seeing the system for the first time, so the flow has to carry its own meaning.

## Accessibility & Inclusion

WCAG AA compliance is required, as recorded in `apps/eclair/docs/brand/accessibility.md`. That covers keyboard navigation and screen reader support, plus contrast that stays sufficient in every theme.
