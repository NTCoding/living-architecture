# Living CAD Design System

Authoritative guide for UI work inside `tools/software-factory-v1/apps/web`.

## Core Identity

- **Palette**: Deep Navy command chrome (`#091526` / `#12233B`) + luminous drafting canvas (`#F3F7FC`) + frosted white glass panels (`blur(20px)`).
- **Drafting Grid**: Dual-scale `21px` minor / `84px` major architectural grid below a `22px` X-axis coordinate ruler.
- **Typography**: `Space Grotesk` (headings & brand), `Inter` (UI controls & prose capped at `680px`), `IBM Plex Mono` (codes, timings, metadata, coordinates). Bundled locally via `@fontsource/*`.
- **Corner Radius**: Uniform `5px` technical corners everywhere (`--cad-radius: 5px`).
- **Motion means something is happening**: nothing on the page moves for decoration. A working indicator pulses while the agent works. That makes it obvious that the page is busy rather than stuck. Nothing else on the page moves. An active state that's not a job running uses concentric static SVG rings and solid colour paths.

## Anti-Drift Guardrails

ESLint enforces hard anti-drift rules across `src/features/**`:

1. Raw colour literals are forbidden. That covers hex values, `rgb()` and `hsl()`. It also covers `rgba()` and `hsla()`.
2. CSS animations (`@keyframes`, `animation:`, Tailwind `animate-*`) are forbidden, so that all motion lives in `src/design-system/tokens/tokens.css` and the primitives that use it, like `WorkingIndicator`.
3. Arbitrary `rounded-[...]` Tailwind overrides are forbidden.
4. Text below `4.5:1` against the surface behind it is forbidden. `--cad-ink-3` and `--cad-blue` aren't text colours. No text is set below `10.5px`.
5. Text on the page background is forbidden. Every word is on a surface, never on the drafting canvas between surfaces.

Use closed-variant primitives from `src/design-system/primitives/` or CSS variables from `src/design-system/tokens/tokens.css`.

### Text Lives On A Surface

No text is ever written straight onto the page background. Words sit in a surface, always: a frosted `GlassPanel`, a `CadCard`, a paper surface, or a row that paints its own background or full border. Text in the gaps between cards is text on the drafting canvas. That breaks the liquid concept, because nothing in the room floats unsupported.

The guard in `src/shell/text-on-surface.spec.tsx` checks every page of the app. It fails when a word is on the page background without a surface behind it.

```tsx
// Good: the heading and its controls sit on a frosted panel.
<GlassPanel padding="sm">
  <h1 className="font-head text-[20px] font-bold text-[var(--cad-ink)]">Planning Board</h1>
</GlassPanel>

// Bad: the heading is written directly on the drafting canvas.
<h1 className="font-head text-[20px] font-bold text-[var(--cad-ink)]">Planning Board</h1>
```

### Text Contrast

Every piece of text must reach at least `4.5:1` against the surface directly behind it. The canvas is the hardest surface to clear, so measure against `--cad-paper` (`#F3F7FC`). That number is the one that has to pass.

| Token               | Use for text                                                               | Ratio on `--cad-paper` |
| ------------------- | -------------------------------------------------------------------------- | ---------------------- |
| `--cad-ink`         | Every sentence somebody has to read to understand what they are looking at | `16.87:1`              |
| `--cad-ink-2`       | Compact metadata only: a timestamp, a count, a filename, a status word     | `6.97:1`               |
| `--cad-blue-ink`    | Blue text: links, active tabs, ordinals, selection labels                  | `6.34:1`               |
| `--cad-teal-ink`    | Teal text: completed and resolved status words                             | `5.09:1`               |
| `--cad-amber-ink`   | Amber text: waiting and blocked status words                               | `4.67:1`               |
| `--cad-crimson-ink` | Crimson text: failure and anomaly status words                             | `5.84:1`               |

Not text colours:

- `--cad-ink-3` is `3.12:1` on paper. Use it for lines and disabled glyphs, never for a label.
- `--cad-blue` is `4.49:1` on paper. It stays on lines and filled shapes, such as a border or a dot. Anywhere blue is the colour of a character, use `--cad-blue-ink`.
- `--cad-teal`, `--cad-amber` and `--cad-crimson` are `2.96:1` to `4.37:1` on paper. They stay on lines and filled shapes too. Text uses the `-ink` shade of the same hue so a status keeps its colour meaning.

A sentence is never set in a lighter grey to make it quieter. If it has to recede, reduce its weight or set it in `font-mono` at a smaller size. Keep its colour at `--cad-ink`.

Nothing is set below `10.5px`. That floor covers every piece of text on the page, even a badge count or a table header.

## Closed Primitives Catalogue

| Primitive          | Purpose                                                                                                     | Variants / Key Props                                                                                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `CommandBar`       | Top navy header bar                                                                                         | Runtime pill plus agent pill (`AGENT: pi`, `AGENT: last seen 23:14:07`, `AGENT: not seen yet`), `Reset Demo Data` in local mode, Inbox badge, Living Architecture lockup |
| `CoordinateRuler`  | Full-width `22px` drafting ruler                                                                            | Axis markers and context label                                                                                                                                           |
| `LayerRail`        | Collapsible left navigation rail                                                                            | Active items, disabled items carrying their own note, future placeholders (`SOON`), collapse `‹` control                                                                 |
| `GlassPanel`       | Frosted translucent container                                                                               | `default` / `elevated` surface intensity                                                                                                                                 |
| `CadCard`          | Blueprint card with corner `+` crosshairs                                                                   | Optional `code`, `statusLabel`, `tone`, optional `onClick`                                                                                                               |
| `FlowNodeStrip`    | Static 6-node SVG workflow visualizer                                                                       | `completed`, `active`, `anomaly`, `pending` node states                                                                                                                  |
| `SegmentedControl` | Compact mono toggle group                                                                                   | `items`, `value`, `onValueChange`                                                                                                                                        |
| `Button`           | Action button                                                                                               | `secondary`, `primary`, `ghost`, `danger`, `sm` / `md`                                                                                                                   |
| `StatusSignal`     | Crisp monospace status badge                                                                                | `neutral`, `cobalt`, `teal`, `amber`, `crimson`                                                                                                                          |
| `DataTable`        | Monospace header + structured rows                                                                          | Section title, summary badge, row cells                                                                                                                                  |
| `Modal`            | Accessible Radix Dialog modal                                                                               | Title, description, open/close state, `narrow` for a decision or `wide` for reading a whole document                                                                     |
| `EmptyState`       | Calm placeholder when lists are empty                                                                       | Title, description, optional action                                                                                                                                      |
| `ErrorNotice`      | Explicit offline / conflict notice                                                                          | `warning` / `error` severity, action callback                                                                                                                            |
| `MarkdownText`     | Markdown that a person reads and can't edit, like an agent's plan                                           | `markdown`; HTML inside the text stays text                                                                                                                              |
| `WorkingIndicator` | Agent working signal: label plus one moving figure; `cube` is the default so call sites never set a variant | `variant`: `orbit`, `conveyor`, `plotter`, `cube`, `scan`, `gear-train`                                                                                                  |

Inspect every primitive live at `/__design-system` when running `pnpm nx serve @software-factory/web`. The design review chose the cube as the `WorkingIndicator` variant. It found the plotter and the scan worth keeping, while the other 3 variants need work.

The `WorkingIndicator` variants cycle in 1 to 1.8 seconds. That speed is deliberate: the panel has to read as busy from a metre away. Every variant also has a still frame under `prefers-reduced-motion: reduce`, so a reduced-motion user still sees that a job is running.

A finished state is a confirmation page, never a bare sentence in a card. The page has these parts:

1. A success mark.
2. The confirmation at display size.
3. A line that tells the person they're finished.
4. The options that remain.

The pattern and its copy rules live in [SP-004: The Confirmation Page](../../../../../docs/conventions/standard-patterns.md); follow that rather than inventing a second one.
