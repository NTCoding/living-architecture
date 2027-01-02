# Approved UX specification of Software Factory v1

This is the approved design of the Software Factory. It describes the visual identity Living CAD first. The structure of the app and every screen follow after that.

**Interactive HTML/CSS reference**: open [`./living-cad-prototype.html`](./living-cad-prototype.html) in a browser to inspect the approved visual identity. It also has these approved views:

- `All Epics`
- `Planning`
- `Epic Workspace`
- `Shipped`

This document replaces the prototype for the views `In Progress` and `Inbox`.

## 1. The visual identity Living CAD

This visual identity replaces the legacy `docs/brand/` themes for the Software Factory and establishes a candidate next-generation Living Architecture brand language.

### Core principles

- **Light daylight interior anchored by a dark CAD command bar**: Deep Navy (`#091526`) top command bar and crisp X-axis coordinate ruler frame a luminous daylight blueprint workspace (`#F3F7FC`).
- **Dual-scale architectural drafting grid**: Crisp `21px` minor / `84px` major blueprint grid layered over subtle cerulean and emerald ambient daylight refractions, visible through floating frosted-glass panels (`backdrop-filter: blur(20px)`).
- **Motion only means something is happening**: nothing moves for decoration. A working indicator pulses while the agent works, so a busy page can't be mistaken for a stuck one. Active states use crisp concentric rings and solid colour paths.
- **No generic AI or Bootstrap tropes**: menus and cards never have an accent stripe on their left edge. Text labels never have a pastel background. Every corner has the same technical radius of `5px`.
- **Bespoke Living Architecture identity**: Top-right brand lockup pairing the geometric connected-node CAD mark with the `Living Architecture` wordmark, directly beside the icon-only Inbox tray.
- **A status is next to what it's about**: never at the other side of the page.
- **Words that people use**: a button describes exactly what happens after a click. A message describes what the person has to know. Both use words that somebody would say out loud.

### Design tokens

| Token group | Values | Usage |
| --- | --- | --- |
| **Command Chrome** | Navy `#091526`, Elevated `#12233B`, Border `#1E3A5F` | Full-width top command bar, primary buttons, active toggles |
| **Drafting Canvas** | Paper `#F3F7FC`, Minor grid `21px` (`rgba(0,102,255,0.026)`), Major grid `84px` (`rgba(0,102,255,0.065)`) | Main viewport backdrop |
| **Frosted Surfaces** | Glass `rgba(255,255,255,0.78)`, High Glass `rgba(255,255,255,0.93)`, Blur `20px` | Floating left Layer rail, columns, cards, document canvas |
| **Ink & Hairlines** | Primary `#0B1626`, Secondary `#44566E`, Muted `#7A8EA8`, Line `rgba(11,22,38,0.12)` | Typography, dividers, registration crosshairs (`+`) |
| **Semantic Signals** | Cobalt `#0066FF` (active/PRD), Teal `#0D9488` (verified/merged), Amber `#D97706` (approval/findings), Crimson `#E11D48` (requires attention/error) | Connected flow-node paths, timelines, crisp status text |
| **Typography** | `Space Grotesk` (headings & brand), `Inter` (UI & readable PRD prose), `IBM Plex Mono` (IDs, coordinates, timings, spans) | Consistent technical + editorial clarity |
| **Geometry** | Radius `5px` everywhere, Desktop wide monitor (`1440×900`) & laptop (`1280×800`) viewports only | No mobile/tablet compromises |

## 2. Information architecture and navigation

The app is built for a single human director who works with AI agents. It doesn't have teams, assignees or permissions.

- **Top Command Bar**:
  - On the left: Sidebar toggle icon + a strip that shows the kind of data and when the agent last looked for work.
  - On the right: **Icon-only Inbox tray** with compact unread badge (opens dedicated Inbox page) + **Living Architecture** logo lockup.
- **X-Axis Coordinate Ruler**: Subtle `22px` drafting ruler directly below the command bar anchoring the CAD identity.
- **Collapsible Left Layer Rail**:
  - The collapse icon (`‹`) is inside the rail header.
  - **Work**: `All Epics` (landing view), `Planning`, `In Progress`, `Shipped`.
  - **Factory Blueprint** *(extensible future sections)*: `Ideas`, `Factory Map`, `Improvement`.

## 3. Core screen specifications

### All Epics (Landing View)

- Three active columns: `Planning | Backlog | In Progress`. No top alert banner.
- Completed epics move out of this board into the separate **Shipped** archive.
- A card has these parts from top to bottom:
  - a technical header strip (`EP-15` + stage/status)
  - a bold title and a summary of 1 line
  - a static connected **6-node flow strip** (`●━━●━━◉──○──○──○`) that also shows the abbreviations of the stages
  - a crisp dashed footer (thread counts, merged ticket ratios, a mark when a ticket requires attention)

### Planning Board

- Supports multiple epics in planning concurrently (`artifacts/planning/PRDs/<slug>/marker.yml`).
- Defaults to **5 grouped columns** (`Discovery | PRD | Architecture | Dogfooding & Delivery | Task Creation`) with sub-stage status in each card header.
- Header toggle switches between **`5 GROUPED`** and **`ALL 10 STAGES`** (horizontal scroll accepted in 10-stage view).

### Epic Workspace and Collaborative PRD Editor

- Two tabs inside an Epic: **`Planning Docs (6)`** and **`Milestone Tickets`**.
- **`Planning Docs`**:
  - Collapsible 6-doc inner rail (`Problem`, `Exploration`, `PRD`, `Architecture`, `Dogfooding`, `Delivery`) with its own in-rail collapse icon (`‹`), independent of the main sidebar toggle.
  - Hybrid rich-text / Markdown web editor (TipTap) backed by repository `.md` files. It has a comfortable Medium-grade reading measure (`680px`) and a `Rich | Source Markdown` toggle.
  - Notion-style inline comment threads anchored to highlighted text passages in the right margin, plus explicit visual callouts when the agent proposes or applies edits.
  - Detached threads (when quoted text was edited outside the UI) preserve and display their original quoted passage (`prefix + quote + suffix`) and original section heading (`§ headingPath`).
- **`Milestone Tickets`**: Read-only list of GitHub issues grouped by `delivery.md` milestones (`M1`, `M2`, ...). A row shows whether the ticket is merged. It also shows the pull request and the active step of the run. An epic that's still being planned doesn't have tickets.
- **`Planning is complete`**: a single panel at the end of the stages with these parts:
  - the way of the plan to the main branch
  - the number of finished tickets
  - the button `Go to the tickets`
  - the button `Mark this epic as shipped`, as soon as every ticket is closed

### In Progress

- Four columns: `Queued | Implementing | AI Review | Your review`. A toggle switches between `BOARD` and `LIST`.
- The header of a card has the number of the ticket and its epic. Its status is next to them, while its title is below.
- The status of a queued ticket is `NEXT` or `READY` when it can start. Otherwise it's `BLOCKED` or `TAKEN`. A blocked ticket also shows what blocks it.
- A click on a card opens the page of the ticket, also when nobody started the ticket yet.
- An empty column has a dashed outline with a short text, so that nobody mistakes it for a card.

### The page of a ticket

The page has these parts, from top to bottom. Nothing else gets added.

1. **Header**: the title with the signal `Requires attention · 2` next to it. The line below it has a link to the epic and a link to the GitHub issue.
2. **Status**: a heading that describes what happens at the moment, such as "The implementer agent is writing the code". Under it are 3 short lines:
   - `Right now`
   - `Where`
   - `Your part`
3. **Timeline**, in the same panel as the status. It has a stop for each step. Every AI review and every fix has its own stop with its result. A step that stopped shows that it requires attention.
4. **Buttons**, in a single row under the timeline. A ticket in `Your review` has these buttons:
   - `View pull request on GitHub`
   - `Let the agents fix my review comments`
5. **Agent conversations**: a collapsed section with the number of unresolved conversations next to its title.
6. **Review findings**: a collapsed section with everything that the AI reviews found. Each finding shows how it was fixed. It also links to the finding on GitHub.
7. **Technical details**: a collapsed section that loads when the person opens it. It has these parts:
   - the model
   - the transcripts
   - the tool calls
   - the tokens

A ticket that nobody started has the heading `Not started` and a timeline that describes what every step does. Its button is `Implement this ticket`. When another ticket blocks it, a sentence above the button explains the reason.

A ticket where the agents failed has the button `Restart implementation`. Its dialog describes what happens to the earlier work.

### Agent conversations

- Everything that an agent raises is a row in this section. The unresolved conversations are on top. A resolved conversation stays in the same list.
- A row shows its title and its status. It also shows who raised it. It opens under the row.
- An open conversation has these parts. The agent writes them in its own words:
  - what the person has to know
  - the exact request
  - what the agent needs to continue
- The person can send questions first. The agent looks things up and answers, but it only continues when the person tells it what to do.

### The dialog "Implement issue"

- `Model` and `Model for the agents' memory` are lists of the models that the factory has a key for. The favourites of the person are on top. The models of each provider are below them.
- `Thinking` is a choice between `OFF | LOW | MEDIUM | HIGH`.
- `Stop and ask for your approval` has 2 checkboxes:
  - "When the plan is written, before any code"
  - "After each AI review, before the fixes"

### Shipped Archive and Dedicated Inbox

- **Shipped**: a separate archive of the completed epics. It shows how many tickets of each epic were merged and it links to its PRD.
- **Inbox**: Dedicated page opened from the top-right inbox tray icon. Each item has an icon and a sentence about what the person has to do. It also shows the ticket or the epic it's about. Several replies of an agent on the same document are a single item.

## 4. Deferred for future iterations (out of scope in V1)

Recorded as muted non-interactive placeholders in the extensible `Factory Blueprint` navigation group without designing their internals now:

- **Ideas** (`project-memory/ideas/` capture and triage).
- **Factory Map & Conventions** (live map of how the repository and factory operate).
- **Continuous Improvement** (tracking how factory feedback and slow-step diagnostics get turned into systemic improvements).
- **Competitor Research** (surveying similar software factory tools).
