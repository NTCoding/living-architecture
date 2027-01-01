# Living CAD Design System

Authoritative guide for UI work inside `tools/software-factory-v1/apps/web`.

## Core identity

- **Palette**: a deep navy bar at the top (`#091526` and `#12233B`) above a light canvas (`#F3F7FC`). The surfaces on the canvas are white.
- **3 layers**: a column lies on the canvas. The white surface with the words lies on that column. There's no fourth layer.
- **Typography**: `Space Grotesk` for titles and `Inter` for everything else. `IBM Plex Mono` is only for code. The fonts are bundled through `@fontsource/*`.
- **Corner radius**: `5px` everywhere (`--cad-radius`).
- **Nothing is there for decoration**: every element on a page tells the person something. Leave out what doesn't.
- **Motion means that something is happening**: the `WorkingIndicator` moves while an agent works. That makes it obvious that the page is busy rather than stuck. A new comment moves once when it arrives.

## Text

### The type scale

These are the only text sizes. Nothing on a page is smaller than `13px`.

| Class | Size | Use |
| --- | --- | --- |
| `text-title` | `24px` | The title of the page |
| `text-section` | `20px` | The title of a document or a window |
| `text-heading` | `17px` | The title of a panel |
| `text-subheading` | `15px` | A question, or the title of a card |
| `text-body` | `14px` | Sentences and buttons |
| `text-small` | `13px` | A date, a count, a hint or a status |

The guard in `src/design-system/tokens/type-scale-guard.spec.ts` fails when a file uses its own size or writes text in capitals.

### The words

- A page uses plain words. It never shows an internal identifier, such as the one of a step.
- A number always has a label next to it.
- Labels are written in normal case, never in capitals.
- A paragraph has 2 sentences at most. Prose is never wider than `680px`.

### Text lives on a surface

Text is never written straight onto the canvas. It belongs on one of these surfaces:

- a `Panel`
- a `CadCard`
- the white head of a `Page`
- a column that paints its own background

The guard in `src/shell/text-on-surface.spec.tsx` checks every page of the app. It fails when a word is on the canvas without a surface behind it.

```tsx
// Good: the page draws its title on the white head.
<Page title="Planning" description="Every epic that is being planned, by stage.">

// Bad: the heading is written directly on the canvas.
<h1 className="font-head text-title font-bold text-[var(--cad-ink)]">Planning</h1>
```

### Text contrast

Every piece of text must reach at least `4.5:1` against the surface directly behind it. The canvas is the hardest surface to clear, so measure against `--cad-paper` (`#F3F7FC`).

| Token | Use for text | Ratio on `--cad-paper` |
| --- | --- | --- |
| `--cad-ink` | Every sentence somebody has to read to understand what they're looking at | `16.87:1` |
| `--cad-ink-2` | Short extra information, such as a date or a count | `6.97:1` |
| `--cad-blue-ink` | Links and the selected item | `6.34:1` |
| `--cad-teal-ink` | The status of finished work | `5.09:1` |
| `--cad-amber-ink` | The status of work that waits for the person | `4.67:1` |
| `--cad-crimson-ink` | The status of a failure | `5.84:1` |

A status is a word on a tint of its own hue, so nobody mistakes it for loose text. Amber needs the darker `--cad-amber-ink-deep` on its tint.

These tokens aren't text colours:

- `--cad-ink-3` is `3.12:1` on paper. Use it for lines and disabled icons, never for a label.
- `--cad-blue` is `4.49:1` on paper. Use `--cad-blue-ink` for text.
- `--cad-teal`, `--cad-amber` and `--cad-crimson` are `2.96:1` to `4.37:1` on paper. Use them for lines and filled shapes. Text uses the `-ink` shade of the same hue.

A sentence is never set in a lighter grey to make it quieter. If nobody needs to read it, delete it.

## Rules that ESLint enforces

These rules apply to everything in `src/features/**`:

1. Raw colours are forbidden. That covers hex values, `rgb()` and `hsl()`.
2. Animations (`@keyframes`, `animation:`, `animate-*`) are forbidden. All motion lives in `src/design-system/tokens/tokens.css`.
3. Corners with their own size (`rounded-[…]`) are forbidden.

Use the primitives from `src/design-system/primitives/` or the CSS variables from `src/design-system/tokens/tokens.css`.

## The primitives

Look at every primitive at `/__design-system` after `pnpm nx serve @software-factory/web`.

### The frame of a page

| Primitive | Purpose |
| --- | --- |
| `CommandBar` | The bar at the top. It shows the state of the factory and its agent beside the inbox |
| `MainMenu` | The menu on the left, which the person can hide |
| `Page` | The white head with the title and the actions. The work comes under it |
| `Panel` | The white surface for the words of a page |

### Things to read

| Primitive | Purpose |
| --- | --- |
| `BoardColumn` | A column of a board. An empty column explains when something comes there |
| `CadCard` | A single ticket or epic on a board. The whole card opens it |
| `DataTable`, `PlainTable` | Rows with the same kinds of values |
| `DetailList` | Single values in a row. Each value has its label above it |
| `DocumentSheet` | The sheet that a planning stage works on |
| `CrystallisingSheet` | The place of a document while the agent works on it |
| `MarkdownText` | Markdown that the person reads and can't edit. HTML inside it stays text |
| `InlineCode` | A title from GitHub. The code between its backticks is drawn as code |
| `StatusSignal` | A status in one to four words |
| `ProgressBar` | How much of something is done. The count is next to it |
| `WorkingIndicator` | An agent is working. It stands still under `prefers-reduced-motion: reduce` |

### Things to use

| Primitive | Purpose |
| --- | --- |
| `Button`, `ButtonLink` | The actions of a page, which has at most one `primary` button |
| `SegmentedControl` | A choice between two or three views |
| `FormField` | The label and the hint around `TextInput`, `TextArea` or `SelectInput` |
| `Modal`, `ModalActions` | A window for one decision (`narrow`) or for reading a whole document (`wide`) |
| `AgentSyncControl` | Sends the person's edits of a document to the agent |

### When there's nothing to show

| Primitive | Purpose |
| --- | --- |
| `LoadingState` | The page is reading something |
| `EmptyState` | There's nothing yet. It explains what comes here and when |
| `ErrorNotice` | Explains what failed and what the person can do about it |
| `RetryNotice` | Something couldn't be read. It has a button to read it again |

A finished state is a confirmation page, never a bare sentence in a card. The pattern and its copy rules live in [SP-004: The Confirmation Page](../../../../../docs/conventions/standard-patterns.md).
