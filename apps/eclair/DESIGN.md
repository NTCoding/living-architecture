---
name: Éclair
description: Flow-based architecture viewer for Rivière graphs
colors:
  stream-flow: "#0D9488"
  stream-current: "#06B6D4"
  stream-coral: "#FF6B6B"
  stream-amber: "#F59E0B"
  stream-ground: "#F8FAFC"
  stream-surface: "#FFFFFF"
  stream-surface-alt: "#F1F5F9"
  stream-border: "#E2E8F0"
  stream-ink: "#1E293B"
  stream-ink-secondary: "#334155"
  stream-ink-muted: "#64748B"
  voltage-current: "#00D4FF"
  voltage-current-deep: "#0066FF"
  voltage-hot-pink: "#FF006E"
  voltage-lime: "#39FF14"
  voltage-ground: "#0A0A0F"
  voltage-surface: "#1A1A24"
  voltage-surface-alt: "#252535"
  voltage-ink: "#FFFFFF"
  voltage-ink-secondary: "#A0A0B0"
  voltage-ink-muted: "#606070"
  circuit-blue: "#0969DA"
  circuit-blue-deep: "#0550AE"
  circuit-green: "#1A7F37"
  circuit-ground: "#F6F8FA"
  circuit-surface: "#FFFFFF"
  circuit-surface-alt: "#EAEEF2"
  circuit-border: "#D0D7DE"
  circuit-ink: "#24292F"
  circuit-ink-secondary: "#57606A"
  circuit-ink-muted: "#6E7781"
  domain-violet: "#7C3AED"
  domain-green: "#059669"
  domain-amber: "#D97706"
  domain-pink: "#DB2777"
  domain-blue: "#2563EB"
  domain-orange: "#EA580C"
  domain-indigo: "#4F46E5"
  semantic-green: "#10B981"
  semantic-amber: "#F59E0B"
  semantic-cyan: "#06B6D4"
  voltage-surface-deep: "#12121C"
  voltage-badge-amber: "#FBBF24"
  circuit-purple: "#8250DF"
  graph-link-violet: "#8B5CF6"
typography:
  display:
    fontFamily: "Rubik, sans-serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1.2
  heading:
    fontFamily: "Rubik, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Lato, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.6
  micro-label:
    fontFamily: "Rubik, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.5px"
  identifier:
    fontFamily: "Fira Code, monospace"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  sm: "6px"
  md: "10px"
  lg: "12px"
  xl: "16px"
  pill: "20px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-secondary:
    backgroundColor: "{colors.stream-surface-alt}"
    textColor: "{colors.stream-ink}"
    rounded: "{rounded.lg}"
    padding: "10px 18px"
    height: "40px"
  filter-chip:
    backgroundColor: "{colors.stream-surface-alt}"
    textColor: "{colors.stream-ink-secondary}"
    rounded: "{rounded.pill}"
    padding: "6px 14px"
    height: "28px"
  node-type-badge:
    backgroundColor: "{colors.stream-flow}"
    textColor: "{colors.stream-surface}"
    rounded: "{rounded.sm}"
    padding: "0 10px"
    height: "24px"
  floating-panel:
    backgroundColor: "{colors.stream-surface}"
    textColor: "{colors.stream-ink}"
    rounded: "{rounded.lg}"
    padding: "12px 16px"
  search-input:
    backgroundColor: "{colors.stream-surface-alt}"
    textColor: "{colors.stream-ink}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
    height: "40px"
---

# Design System: Éclair

## Overview

**Creative North Star: "The Switchyard"**

Éclair shows where work flows and where it arrives. A switchyard makes that legible from a distance, because every track stays visible at once. Signals there are lights rather than sentences. The graph is the yard; the interface around it is the control room.

### Lighting Conditions

Stream lights the yard for daylight and presentation, using teal flow against soft shadow. Voltage lights it for night work, where edges glow against near-black. Circuit lights it flat and plain, in the manner of a GitHub diff.

Colour and corner radius change between the themes. Behaviour doesn't, because a switchyard that moved its levers when the lights changed would be untrustworthy.

### What Was Rejected

Several things were ruled out early, since each would compete with the graph itself.

- Decorative chrome was rejected, because it competes with the data.
- Gradient fills on panels were rejected, because the ground should stay calm.
- Illustration in place of the live graph was rejected, because the graph is the product.

PRODUCT.md requires a first-time reader to trust what they see. Every mark on the canvas therefore means something. Anything purely ornamental was left out.

**Key Characteristics:**

- The canvas means the most, so chrome stays quiet.
- A single behaviour under three different lights.
- Saturated component colours against a calm ground.
- Monospace for anything a developer would type.
- Depth from shadow and stroke, not from heavy borders.

## Colors

Each theme is a palette for the same instrument, seen under different light.

### Primary

- **Stream flow teal** (#0D9488): the default primary. It marks selection and hover borders.
- **Stream current** (#06B6D4): the far end of the flow gradient.
- **Voltage current** (#00D4FF): electric cyan on near-black. Edges glow with it. Focus rings glow too.
- **Voltage current deep** (#0066FF): the gradient partner that gives Voltage its charge.
- **Circuit blue** (#0969DA): the GitHub link blue for primary actions. Edges take the same blue.
- **Circuit blue deep** (#0550AE): the pressed state for that blue.

### Neutral

| Role | Stream | Voltage | Circuit |
|---|---|---|---|
| Ground | #F8FAFC | #0A0A0F | #F6F8FA |
| Surface | #FFFFFF | #1A1A24 | #FFFFFF |
| Surface alt | #F1F5F9 | #252535 | #EAEEF2 |
| Border | #E2E8F0 | rgba(0, 212, 255, 0.2) | #D0D7DE |
| Ink | #1E293B | #FFFFFF | #24292F |
| Ink secondary | #334155 | #A0A0B0 | #57606A |
| Ink muted | #64748B | #606070 | #6E7781 |

Voltage inverts the ladder, so surfaces read lighter than the ground. The light themes work the same way, which means contrast builds the hierarchy rather than absolute lightness.

### Component Type Colours

Component type brings its own semantic palette, used by graph nodes. Badges and flow-step circles draw from the same source.

| Type | Stream | Voltage | Circuit |
|---|---|---|---|
| UI | #F43F5E | #FB7185 | #E11D48 |
| API | #0D9488 | #00D4FF | #0969DA |
| UseCase | #A78BFA | #C4B5FD | #A78BFA |
| DomainOp | #06B6D4 | #22D3EE | #0550AE |
| Event | #F59E0B | #F97316 | #BF8700 |
| EventHandler | #EAB308 | #FACC15 | #9A6700 |
| Custom | #78716C | #A8A29E | #57534E |
| External | #94A3B8 | #94A3B8 | #9CA3AF |

Custom types defined inside a graph draw from a fixed per-theme palette, so a type keeps its colour in every view.

### Domain and Semantic Colours

These values sit outside the theme ladder. A domain badge keeps its meaning in every theme. A status colour does the same.

| Role | Value |
|---|---|
| Domain badge violet | #7C3AED |
| Domain badge green | #059669 |
| Domain badge amber | #D97706 |
| Domain badge pink | #DB2777 |
| Domain badge blue | #2563EB |
| Domain badge orange | #EA580C |
| Domain badge indigo | #4F46E5 |
| Semantic green | #10B981 |
| Semantic amber | #F59E0B |
| Semantic cyan | #06B6D4 |
| Semantic purple | #8B5CF6, the same value as the graph link |
| Voltage canvas deep stop | #12121C |
| Voltage integration badge | #FBBF24 |
| Circuit purple | #8250DF |

A domain badge pairs a solid text colour with a 15 per cent tint behind it. The purple badge, for example, sets #7C3AED text on a 15 per cent tint of #8B5CF6. Text and tint therefore come from different hues. The semantic values mark a positive or warning state wherever one appears.

### Rules

**The Three Lights Rule.** A component reads colour from the active theme's variables. A literal hex value inside a component is a bug.

**The One Exception Rule.** The violet #8B5CF6 marks the jump from a written flow into the graph. It stays constant across themes, because that affordance should look identical wherever it appears.

**The Ground Rule.** The canvas never competes with its nodes. If a surface draws the eye before the data does, the surface is too loud.

**The Label Contrast Rule.** A small label takes the foreground that clears 4.5:1 against its own fill. White works on Circuit blue and on the darker component colours. The teal and cyan fills need near-black ink instead.

## Typography

| Role | Stream | Voltage | Circuit |
|---|---|---|---|
| Display | Rubik | Space Grotesk | JetBrains Mono |
| Body | Lato | Inter | Inter |
| Mono | Fira Code | Fira Code | JetBrains Mono |

The pairing has one job. Geometric display gives headings a technical feel. Body copy stays quiet at 14px, which matters across a long session. Monospace marks anything a developer would type, such as an API path or an event topic.

### Hierarchy

- **Display** (display face, 700, 28px, 1.2): page titles such as "Full Graph".
- **Title** (display face, 700, 20px): modal headers and inspector headings.
- **Body** (400, 14px, 1.6): prose and control labels.
- **Micro-label** (600, 11px to 12px, uppercase, 0.5px tracking): stat labels and node-type badges.
- **Identifier** (500 to 600, 13px, mono): flow steps and component references.

Stat readouts use the display face at 24px. The flow gradient clips to the text.

## Layout

The app fills the viewport. A fixed header stands above a sidebar, while the routed view takes what remains. The domain detail page sizes its graph panel with `h-[min(70vh,720px)]`, which also sets the `min-h-[500px]` floor. Other canvases take whatever space their view gives them.

Control gaps land at 8px or 12px, on a spacing rhythm of 4px. Section padding runs between 16px and 24px, while page headers take 32px. Panels that float over the canvas are clamped to `min(320px, calc(100% - 32px))`, which keeps them usable on a narrow window.

Breakpoints are few:

- Below 768px, the layout stacks into one column. Labels drop to their icon-only form.
- Between 769px and 1024px, grids tighten to a narrower minimum column.

The canvas ground is a two-stop diagonal gradient under a dotted radial pattern. That pattern runs at a 20px pitch using a 0.75px dot. Stream and Circuit use a slate dot, while Voltage lightens it.

## Elevation & Depth

Depth comes from shadow and stroke rather than from outlines. Voltage adds glow to that vocabulary.

### Layer Stack

| Layer | Stack order |
|---|---|
| Ground gradient | 0 |
| Dot pattern | 1 |
| Edges | 2 |
| Nodes | 3 |
| Labels | 4 |
| Tooltips and overlays | 5 |

Layers keep that fixed order, so nothing crosses the labels without rising to an overlay.

### Nodes and Panels

Nodes separate from the canvas using a contrast stroke and a drop shadow. Stream takes a white 3px stroke and a `drop-shadow(0 4px 10px rgba(0, 0, 0, 0.25))`. Voltage swaps that for a cyan stroke and a glow of `drop-shadow(0 0 12px rgba(0, 212, 255, 0.4))`. Circuit keeps a hairline shadow of `drop-shadow(0 2px 6px rgba(0, 0, 0, 0.15))`.

Panels float above all of that. Each panel takes a translucent surface and a 1px border, sitting behind an 8px backdrop blur. The blur keeps the graph readable underneath without letting it compete.

**Shadow Vocabulary**

- `0 4px 12px rgba(0, 0, 0, 0.08)` for floating panels in Stream.
- `0 2px 8px rgba(0, 0, 0, 0.1)` for secondary button hover.
- `0 4px 12px rgba(0, 0, 0, 0.3)` for panels in Voltage, which also glow softly.
- `0 8px 24px rgba(13, 148, 136, 0.15)` for a lit flow card in Stream.
- `0 1px 3px rgba(0, 0, 0, 0.1)` for panels in Circuit.
- `0 20px 25px -5px rgba(0, 0, 0, 0.1)` for the domain detail modal.

## Shapes

Corners follow the theme's temperament. Stream rounds generously, at a 12px base radius inside a 6px to 16px scale. Voltage tightens to 8px. Circuit squares off at 6px, closer to a code host than to a product page.

Small controls divide the base radius in half. An icon button therefore looks inset rather than separate from its surface. Filter chips break the scale entirely and use a 20px pill, so a filter reads as a token instead of a button.

Borders stay at 1px except on Stream cards, where a 2px border shows the hover colour change. External domains in the domain map use a dashed border. Flow traces use a 3px left border in the primary colour.

## Components

### Chrome

**The header and wordmark** set an 18px heading at 600 weight, using the flow gradient clipped to the text. The gradient is the brand, so it appears on the wordmark. Stat readouts borrow it too. Chrome stays flat.

**The theme switcher** presents the themes as a tablist. Tab moves between the tabs. Enter or Space selects one. `aria-selected` marks the active tab, while the choice persists in `localStorage`.

**The secondary button** stands 40px tall, at 10px by 18px padding on the base radius. Hover swaps to the secondary surface and lights the border in the primary colour.

**The icon button** is a 32px square on half the base radius. It handles graph links and close affordances, both of which brighten into the primary colour on hover.

### Inputs and Filters

**The filter chip** is a 20px pill on the tertiary surface, set at 12px. A selected chip inverts to the primary fill. Its label then needs the foreground that passes 4.5:1 there, which is near-black ink in Stream.

**The search input** is a 40px field. A 16px icon leads it at a 12px offset. Focus removes the outline and lights the border, which is the house pattern across the app.

### Reading Surfaces

**The stats bar** is a bordered surface of stat items, each showing an 11px uppercase micro-label above a 24px display value. Items divide on a vertical hairline, which turns horizontal below 768px.

**The flow item** is a bordered card. A monospace flow title runs at 14px, above a lowercase domain label at 12px. A row of 32px actions aligns to the right. Hover lights the border and adds the shadow.

**The node type badge** is a 24px label in uppercase, set at 11px. Its fill comes from the component type colour, while the stylesheet sets white text on every one. That white gives only 2.15:1 on the Stream Event amber, so the label contrast rule is the target rather than current behaviour.

**The floating panel** gives filters and the inspector a translucent, blurred surface. It never covers the whole canvas. Below 768px it hides its divider rules.

### The Graph

**The graph canvas** is the signature component. Its ground is a dotted radial pattern. Nodes take a 10px to 14px radius with a contrast stroke. Edges run at 0.5 to 0.6 opacity, below the nodes they connect. Event edges are drawn dashed, so an asynchronous step reads differently from a call. Labels use a paint-order outline in the canvas colour, which keeps them readable over any neighbour.

## Do's and Don'ts

### Do

- **Do** read every colour from the theme variables, so all three themes keep working.
- **Do** run component references in the mono face, including flow steps.
- **Do** keep edges quieter than nodes, at 0.5 to 0.6 opacity.
- **Do** outline labels in the canvas colour using `paint-order: stroke fill`.
- **Do** honour the 44px touch target minimum on mobile.
- **Do** respect `prefers-reduced-motion`. The stylesheet has no media query for it yet, so new motion needs one.
- **Do** keep focus visible at a 2px offset, using the theme's ring.

### Don't

- **Don't** hard-code a hex value inside a component. The violet graph-link affordance is the sole exception.
- **Don't** paint gradients across panels or cards, because the ground should stay calm.
- **Don't** draw grid lines on the canvas. The pattern is dotted and radial.
- **Don't** change behaviour between themes. Radius and colour are the only differences.
- **Don't** let chrome compete with the canvas, since a full-bleed panel defeats the graph.
- **Don't** use the Stream teal for small body text. At 3.5:1 it only passes at large sizes.
- **Don't** set white label text on a light fill such as the teal or the cyan. Use near-black ink there instead.
