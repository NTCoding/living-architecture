# Software Factory v1 — Approved UX Specification

The approved Living Architecture Software Factory UX blueprint covering information architecture, screen specifications, and the Living CAD visual identity.

**Interactive HTML/CSS reference**: open [`./living-cad-prototype.html`](./living-cad-prototype.html) in a browser to inspect every approved core view (`All Epics`, `Planning` with `5 / 10` toggle, `Epic Workspace` with `Planning Docs` & `Milestone Tickets` tabs, `In Progress` with `Timelines | Board` toggle & progressive-disclosure spans, `Shipped`, and top-right `Inbox`).

## 1. Visual identity — Living CAD (Navy Command Frame & X-Axis Ruler)

This visual identity replaces the legacy `docs/brand/` themes for the Software Factory and establishes a candidate next-generation Living Architecture brand language.

### Core principles

- **Light daylight interior anchored by a dark CAD command bar**: Deep Navy (`#091526`) top command bar and crisp X-axis coordinate ruler frame a luminous daylight blueprint workspace (`#F3F7FC`).
- **Dual-scale architectural drafting grid**: Crisp `21px` minor / `84px` major blueprint grid layered over subtle cerulean and emerald ambient daylight refractions, visible through floating frosted-glass panels (`backdrop-filter: blur(20px)`).
- **Motion only means something is happening**: nothing moves for decoration. A working indicator pulses while the agent works, so a busy page can't be mistaken for a stuck one. Active states use crisp concentric rings and solid colour paths.
- **No generic AI or Bootstrap tropes**: Zero left-edge accent stripes on menus or cards, zero pastel background fills behind text labels, and uniform `5px` technical corner radii across buttons, inputs, cards, and panels.
- **Bespoke Living Architecture identity**: Top-right brand lockup pairing the geometric connected-node CAD mark with the `Living Architecture` wordmark, sitting cleanly beside the icon-only Inbox tray.

### Design tokens

| Token group | Values | Usage |
| --- | --- | --- |
| **Command Chrome** | Navy `#091526`, Elevated `#12233B`, Border `#1E3A5F` | Full-width top command bar, primary buttons, active toggles |
| **Drafting Canvas** | Paper `#F3F7FC`, Minor grid `21px` (`rgba(0,102,255,0.026)`), Major grid `84px` (`rgba(0,102,255,0.065)`) | Main viewport backdrop |
| **Frosted Surfaces** | Glass `rgba(255,255,255,0.78)`, High Glass `rgba(255,255,255,0.93)`, Blur `20px` | Floating left Layer rail, columns, cards, document canvas |
| **Ink & Hairlines** | Primary `#0B1626`, Secondary `#44566E`, Muted `#7A8EA8`, Line `rgba(11,22,38,0.12)` | Typography, dividers, registration crosshairs (`+`) |
| **Semantic Signals** | Cobalt `#0066FF` (active/PRD), Teal `#0D9488` (verified/merged), Amber `#D97706` (approval/wait), Crimson `#E11D48` (anomaly/error) | Connected flow-node paths, Gantt bars, crisp status text |
| **Typography** | `Space Grotesk` (headings & brand), `Inter` (UI & readable PRD prose), `IBM Plex Mono` (IDs, coordinates, timings, spans) | Consistent technical + editorial clarity |
| **Geometry** | Radius `5px` everywhere, Desktop wide monitor (`1440×900`) & laptop (`1280×800`) viewports only | No mobile/tablet compromises |

## 2. Information architecture and navigation

Built for a single human director orchestrating AI agents — zero multi-user team chrome, assignee pickers, or permission clutter.

- **Top Command Bar**:
  - Left: Sidebar toggle icon + live read-only Mastra status strip (`MASTRA-V3 · active runs · anomaly alert`).
  - Right: **Icon-only Inbox tray** with compact unread badge (opens dedicated Inbox page) + **Living Architecture** logo lockup.
- **X-Axis Coordinate Ruler**: Subtle `22px` drafting ruler directly below the command bar anchoring the CAD identity.
- **Collapsible Left Layer Rail**:
  - Collapse icon (`‹`) sits directly inside the rail header.
  - **Work**: `All Epics` (landing view), `Planning`, `In Progress`, `Shipped`.
  - **Factory Blueprint** *(extensible future sections)*: `Ideas`, `Factory Map`, `Improvement`.

## 3. Core screen specifications

### All Epics (Landing View)

- Three active columns: `Planning | Backlog | In Progress`. No top alert banner.
- Completed epics move out of this board into the separate **Shipped** archive.
- Card anatomy: technical header strip (`EP-15` + stage/status), bold title, concise 1-line summary, static connected **6-node flow strip** (`●━━●━━◉──○──○──○`) with stage abbreviations, and a crisp dashed footer (thread counts, merged ticket ratios, active anomaly flag).

### Planning Board

- Supports multiple epics in planning concurrently (`artifacts/planning/PRDs/<slug>/marker.yml`).
- Defaults to **5 grouped columns** (`Discovery | PRD | Architecture | Dogfooding & Delivery | Task Creation`) with sub-stage status in each card header.
- Header toggle switches between **`5 GROUPED`** and **`ALL 10 STAGES`** (horizontal scroll accepted in 10-stage view).

### Epic Workspace and Collaborative PRD Editor

- Two tabs inside an Epic: **`Planning Docs (6)`** and **`Milestone Tickets`**.
- **`Planning Docs`**:
  - Collapsible 6-doc inner rail (`Problem`, `Exploration`, `PRD`, `Architecture`, `Dogfooding`, `Delivery`) with its own in-rail collapse icon (`‹`), independent of the main sidebar toggle.
  - Hybrid rich-text / Markdown web editor (TipTap) backed by repository `.md` files, capped at a comfortable Medium-grade reading measure (`680px`), with a `Rich | Source Markdown` toggle.
  - Notion-style inline comment threads anchored to highlighted text passages in the right margin, plus explicit visual callouts when the agent proposes or applies edits.
  - Detached threads (when quoted text was edited outside the UI) preserve and display their original quoted passage (`prefix + quote + suffix`) and original section heading (`§ headingPath`).
- **`Milestone Tickets`**: Read-only list of GitHub issues grouped by `delivery.md` milestones (`M1`, `M2`, ...) showing merged state, PR links, and active Mastra step.

### In Progress Board and Progressive-Disclosure Mastra Telemetry

- Strictly **read-only** in V1 — triggers and blocker replies stay in CLI or GitHub.
- Supports toggling between **`TIMELINES`** (precision X-axis timing ruler with proportional Gantt step bars for every active run so a 30-minute review visually jumps out) and **`BOARD`** (`Queued | Implementing | AI Review | Human Review`).
- **Progressive disclosure for Mastra telemetry**:
  - Default surface stays calm: pipeline durations, automated reviewer verdicts (`arch`, `code-review`, `bug-scanner`, `coderabbit`), and GitHub links.
  - Three on-demand buttons load deep `.factory/mastra.db` data inline without leaving the Factory UI: **`Inspect Spans & Tokens`**, **`Load Tool Calls`**, and **`Load Agent Transcripts`**.

### Shipped Archive and Dedicated Inbox

- **Shipped**: Separate archive listing completed epics, ticket merge totals, and direct links to historical PRDs.
- **Inbox**: Dedicated page opened from the top-right inbox tray icon, grouping agent replies on PRDs, stage approvals ready, slow/suspended Mastra runs, and GitHub PRs ready for human review.

## 4. Deferred for future iterations (out of scope in V1)

Recorded as muted non-interactive placeholders in the extensible `Factory Blueprint` navigation group without designing their internals now:

- **Ideas** (`project-memory/ideas/` capture and triage).
- **Factory Map & Conventions** (live map of how the repository and factory operate).
- **Continuous Improvement** (tracking how factory feedback and slow-step diagnostics get turned into systemic improvements).
- **Competitor Research** (surveying similar software factory tools).
