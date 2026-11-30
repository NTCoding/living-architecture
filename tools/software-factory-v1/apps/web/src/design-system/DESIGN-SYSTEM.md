# Living CAD Design System

Authoritative guide for UI work inside `tools/software-factory-v1/apps/web`.

## Core Identity

- **Palette**: Deep Navy command chrome (`#091526` / `#12233B`) + luminous drafting canvas (`#F3F7FC`) + frosted white glass panels (`blur(20px)`).
- **Drafting Grid**: Dual-scale `21px` minor / `84px` major architectural grid below a `22px` X-axis coordinate ruler.
- **Typography**: `Space Grotesk` (headings & brand), `Inter` (UI controls & prose capped at `680px`), `IBM Plex Mono` (codes, timings, metadata, coordinates). Bundled locally via `@fontsource/*`.
- **Corner Radius**: Uniform `5px` technical corners everywhere (`--cad-radius: 5px`).
- **Motion means something is happening**: nothing on the page moves for decoration. A working indicator pulses while the agent works, so it is obvious the page is busy rather than stuck, and that is the only thing that moves. An active state that is not a job running uses concentric static SVG rings and solid colour paths.

## Anti-Drift Guardrails

ESLint enforces hard anti-drift rules across `src/features/**`:

1. Raw hex, `rgb()`, `rgba()`, `hsl()`, and `hsla()` literals are forbidden.
2. CSS animations (`@keyframes`, `animation:`, Tailwind `animate-*`) are forbidden, so that all motion lives in `src/design-system/tokens/tokens.css` and the primitives that use it, like `WorkingIndicator`.
3. Arbitrary `rounded-[...]` Tailwind overrides are forbidden.

Use closed-variant primitives from `src/design-system/primitives/` or CSS variables from `src/design-system/tokens/tokens.css`.

## Closed Primitives Catalogue

| Primitive | Purpose | Variants / Key Props |
| --- | --- | --- |
| `CommandBar` | Top navy header bar | Runtime mode pill (`local` / `bff`), active runs strip, `Reset Demo Data` in local mode, Inbox badge, Living Architecture lockup |
| `CoordinateRuler` | Full-width `22px` drafting ruler | Axis markers and context label |
| `LayerRail` | Collapsible left navigation rail | Active items, future placeholders (`muted`, non-interactive), collapse `‹` control |
| `GlassPanel` | Frosted translucent container | `default` / `elevated` surface intensity |
| `CadCard` | Blueprint card with corner `+` crosshairs | Optional `code`, `statusLabel`, `tone`, optional `onClick` |
| `FlowNodeStrip` | Static 6-node SVG workflow visualizer | `completed`, `active`, `anomaly`, `pending` node states |
| `SegmentedControl` | Compact mono toggle group | `items`, `value`, `onValueChange` |
| `Button` | Action button | `secondary`, `primary`, `ghost`, `danger`, `sm` / `md` |
| `StatusSignal` | Crisp monospace status badge | `neutral`, `cobalt`, `teal`, `amber`, `crimson` |
| `DataTable` | Monospace header + structured rows | Section title, summary badge, row cells |
| `Modal` | Accessible Radix Dialog modal | Title, description, open/close state |
| `EmptyState` | Calm placeholder when lists are empty | Title, description, optional action |
| `ErrorNotice` | Explicit offline / conflict notice | `warning` / `error` severity, action callback |
| `WorkingIndicator` | Agent working signal: label plus one moving figure | `variant`: `orbit`, `lathe`, `conveyor`, `mercury`, `plotter`, `cube`, `scan`, `gear-train` |

Inspect every primitive live at `/__design-system` when running `pnpm nx serve @software-factory/web`. Compare the eight `WorkingIndicator` variants side by side at `/__mockups/working-indicator`.

The `WorkingIndicator` variants cycle in 1 to 1.8 seconds. That speed is deliberate: the panel has to read as busy from a metre away. Every variant also holds a still frame under `prefers-reduced-motion: reduce`, so a reduced-motion user still sees that a job is running.
