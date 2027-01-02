# Design system

The rules the components encode, and the reasoning behind the ones that are not
obvious from the code. Read this before adding a component or a colour.

## Principles

1. **The interface is quiet; colour belongs to data.** Surfaces are near-neutral
   with a trace of warmth and must never read as a colour. Buttons and chrome
   use ink and line tokens. The chart is the one bright thing on the page, so
   the account figures carry its swatches and no fill. Cards have no outline. A saturated primary button would
   compete with the chart in every screenshot of the tool.
2. **Projection language sits with the figure.** The framing constraint is not
   a footer disclaimer. `Callout`, `StatTile` context lines and the
   `RulesStamp` exist so that qualifying text lives next to the number it
   qualifies.
3. **Every figure is traceable.** Rule parameters render with a `SourceLink`.
   Every view carries a `RulesStamp`, in the sticky header and the footer, not
   repeated beside the figures. Nothing renders a rule value that did not
   come through `src/rules`.
4. **Every chart has a table.** `ChartFrame` renders the table for screen
   readers while the chart is showing, and as a visible view on request.
5. **Motion carries comparison, not decoration.** Short, interruptible,
   unidirectional. `MotionConfig reducedMotion="user"` is set at the root.

## Tokens

Defined in `src/index.css` as raw variables under `:root` and `.dark`, then
mapped into Tailwind with `@theme inline` so utilities resolve at runtime.

| Group    | Utilities                                                                   | Use                                                 |
| -------- | --------------------------------------------------------------------------- | --------------------------------------------------- |
| Surfaces | `bg-canvas` `bg-surface` `bg-surface-2` `bg-surface-3` `bg-surface-inverse` | Page, cards, insets, pressed states, primary button |
| Ink      | `text-ink` `text-ink-muted` `text-ink-subtle` `text-ink-inverse`            | Primary, secondary, caption/tick text               |
| Lines    | `border-line` `border-line-strong` `border-line-control`                    | Dividers; raised-card edges; control borders        |
| Accent   | `text-accent` `bg-accent-soft` `outline-focus`                              | Links, info callouts, focus ring                    |
| Status   | `good` `warning` `serious` `critical` and `*-ink`                           | State only. Always with a glyph or label            |
| Series   | `oa` `sa` `ma` `ra` `accrued` and `*-soft`                                  | Data only                                           |

`line-control` is the only line token for a boundary that identifies a control
(inputs, selects, checkboxes, the switch's off track, secondary buttons, the
info tip). WCAG 1.4.11 asks 3:1 there:

| `--line-control` | `surface` | `canvas` | `surface-2` |
| ---------------- | --------- | -------- | ----------- |
| Light `#848078`  | 3.87:1    | 3.64:1   | 3.42:1      |
| Dark `#787570`   | 3.76:1    | 4.05:1   | 3.38:1      |

On `surface-3`, which a secondary button shows only while pressed, it is 3.04:1
light and 2.88:1 dark. `line` and `line-strong` are decorative and exempt.

In SVG, use the raw variables (`var(--series-oa)`) via
`src/theme/series.ts` — never a hex value, never an index into an array.

## Text sizes

Three sizes for running text and labels. Add no others.

| Size | Class                            | Use                                    |
| ---- | -------------------------------- | -------------------------------------- |
| 12px | `text-[0.75rem]`, `text-xs`      | Captions, hints, source chips, ticks   |
| 14px | `text-[0.875rem]`, `text-sm`     | Labels, rows, controls, secondary text |
| 15px | `text-[0.9375rem]`, body default | Body copy and subheadings              |

The typeface is Figtree (SIL Open Font License), one variable file served from
`src/assets/fonts`. Never load a font from another host: it would report every
visit to that host.

Two weights, 400 and 500: hierarchy comes from size and ink, not from bold.
Letter spacing stays at zero below 40px. Inputs and default buttons are 40px tall.

Card titles are 18px. Headings and headline figures are larger and sit outside this scale. The one
smaller mark is the "?" inside `InfoTip`, which is drawn as an icon.

Visible dates are in words: `1 January 2026` (`formatEffectiveDate`) or
`December 2026` (`formatMonth`), never `2026-12`.

## Data colour

The five series hues are categorical slots 1, 2, 3, 7 and 8 of the reference
data-viz palette, in that order, validated as a set against both surfaces with
the palette validator (adjacent pairs, which is the correct pairlist for line
and stacked-area charts).

| Series             | Slot     | Light     | Dark      |
| ------------------ | -------- | --------- | --------- |
| Ordinary Account   | 1 blue   | `#2a78d6` | `#3987e5` |
| Special Account    | 2 orange | `#eb6834` | `#d95926` |
| MediSave Account   | 3 aqua   | `#1baf7a` | `#199e70` |
| Retirement Account | 7 violet | `#4a3aa7` | `#9085e9` |
| Accrued interest   | 8 red    | `#e34948` | `#e66767` |

Validator result (September 2026):

- **Light:** all checks pass. Worst adjacent CVD ΔE 9.2 (aqua ↔ orange,
  deuteranopia); worst normal-vision ΔE 27.6. Contrast **warn** on aqua
  (2.74:1) — relief is the table view and the legend, both always present.
- **Dark:** all checks pass. Worst adjacent CVD ΔE 9.4; worst normal-vision
  ΔE 22.5; every hue ≥ 3:1 on the dark surface.

An earlier candidate using slot 4 (yellow) for the Retirement Account failed
the dark-mode normal-vision floor against accrued-interest red (ΔE 13.0), which
is why the Retirement Account is violet.

The Special and Retirement accounts never appear at the same age — SA closes as
RA opens — so their adjacency in the draw order never puts both on screen.

**Changing a series colour means re-running the validator for both modes and
updating this table.**

## Accessibility contract

- WCAG 2.2 AA. One focus treatment (`:focus-visible`, 2px `--focus`), never
  removed.
- Controls: real `button`, `input`, `select`. Radio groups and tabs implement
  roving tabindex with arrow, Home and End keys.
- Every form control goes through `Field`, which owns the label, hint and error
  ids and the `aria-describedby` chain.
- Tooltips meet 1.4.13: dismissible with Escape, hoverable, persistent. They hold
  supplementary explanation only.
- Icon-only buttons require a `label` prop; it is not optional in the type.
- Abbreviated figures (`$1.2M`) carry their full value in `aria-label`.
- Scrollable tables are focusable, labelled regions.
- Status is never colour alone: `Badge` and `Callout` render a glyph.

## Responsiveness

Designed at 360px first. The header moves the rules stamp to its own row below
`md` rather than hiding it. Tables scroll horizontally inside their own
container with a sticky first column; the page body never scrolls sideways.

## Page layout

The projection page (`src/pages/ProjectionPage.tsx`) is one column at every
width, so there is one scroll, and the visual, reading and focus orders are the
same:

1. **Stage** (`Stage.tsx`). The answer first: the total and the four accounts at
   one age, the chart, and the slider that moves that age. Dragging the slider,
   pointing at the chart or pressing an event button changes all of them
   together. It opens at the end of the projection, which the title promises.
2. **Inputs.** Age, salary, growth and housing plan in one row of sliders
   directly beneath the chart. Home fields open only with a loan.
3. **Detail.** Everything else in tabs, one topic at a time. Unselected tabs stay
   mounted but hidden (`TabPanel keepMounted`), so links into them work and the
   framing tests still read their text.

One scenario is a stacked chart, whose top edge is the total; the account
figures above it are its legend. Each band is a light tint with a 2px line on
top. Events are unnamed dots on the total; the marker's label names one when it
gets there. Keep names, numbers and rules for events off the plot. Two scenarios
are drawn as lines, because two stacks would hide each other.

Charts are SVG drawn with visx (`Plot` for the axes and pointer, `LinePlot` and
`StackPlot` on top). Curves flow to new values and the marker glides; under
reduced motion both change at once.

An earlier layout put the inputs in a column beside a stack of result cards.
Feedback was that two long columns showed everything at once. Do not add a
second column of content, or a card outside the tabs, without a reason.

The page opens on a projection of the default form values
(`DEFAULT_FORM` in `src/pages/projection/form.ts`) rather than an empty form,
and with no housing plan, so no particular purchase is put in front of every
visitor.

## Form behaviour

- Fields are grouped in real `<fieldset>`s, so each legend is announced with
  its controls. The legend is floated so it takes part in normal layout.
- Errors come from the engine's validator, never from the components, so the
  form and the engine cannot disagree about what is valid. A wrong value is
  flagged as soon as it is entered; a missing value only once the field has
  been visited, so a form the visitor has not reached is not a wall of
  "required".
- While the inputs cannot be projected, the last complete projection stays on
  screen under a caution callout that lists every problem, including any
  beside a field the visitor has not reached. Figures never vanish mid-edit.
- Fields that do not apply are not rendered at all, rather than disabled, and
  the validator ignores them, so leftovers can never block a projection.

The design system preview is served at `/design-system` in development builds
only, and is dropped from the production bundle.

## Export

`ExportPanel` saves the projection as a PNG or, through the browser's print
window, as a PDF. Both render the same `ExportSheet`, always in the light theme
(`.light-scope`).

An export must carry the assumptions and the rules-as-at date. The exporters
take only an `ExportDocument`, whose constructor is private, and
`ExportDocument.build` throws rather than produce one without them. Add new
export content there, not in an exporter.

## Component inventory

| Component                                                            | File                      | Notes                                        |
| -------------------------------------------------------------------- | ------------------------- | -------------------------------------------- |
| `Button`, `IconButton`                                               | `ui/Button.tsx`           | primary / secondary / ghost / link           |
| `Field`, `useFieldControl`                                           | `ui/Field.tsx`            | Label, hint, error wiring                    |
| `TextInput`, `NumericInput`, `MoneyInput`, `PercentInput`            | `ui/Input.tsx`            | Format on blur, clamp on blur                |
| `Select`                                                             | `ui/Select.tsx`           | Native select                                |
| `SegmentedControl`                                                   | `ui/SegmentedControl.tsx` | Radio group with sliding indicator           |
| `Slider`                                                             | `ui/Slider.tsx`           | Native range; basis for the timeline scrub   |
| `Switch`, `Checkbox`                                                 | `ui/Toggle.tsx`           |                                              |
| `Card`, `CardHeader`, `CardBody`, `CardFooter`, `Section`, `Divider` | `ui/Card.tsx`             |                                              |
| `Badge`, `Swatch`                                                    | `ui/Badge.tsx`            |                                              |
| `Callout`                                                            | `ui/Callout.tsx`          | note / info / caution / critical             |
| `Tooltip`, `InfoTip`                                                 | `ui/Tooltip.tsx`          |                                              |
| `Disclosure`                                                         | `ui/Disclosure.tsx`       | Derivations and rule tables, not assumptions |
| `Tabs`, `TabList`, `Tab`, `TabPanel`                                 | `ui/Tabs.tsx`             |                                              |
| `Table`, `THead`, `TBody`, `TFoot`, `Tr`, `Th`, `Td`                 | `ui/Table.tsx`            |                                              |
| `Money`, `MoneyDelta`, `Percent`                                     | `ui/Value.tsx`            | All figures render through these             |
| `StatTile`                                                           | `ui/StatTile.tsx`         | Headline numbers                             |
| `SourceLink`                                                         | `ui/SourceLink.tsx`       | Per-figure attribution; `subject` names it   |
| `VisuallyHidden`, `LiveRegion`, `Skeleton`, `DefinitionList`, `Kbd`  | `ui/Misc.tsx`             |                                              |
| `ChartFrame`                                                         | `chart/ChartFrame.tsx`    | Title, summary, legend, chart/table views    |
| `Plot`, `LinePlot`                                                   | `chart/`                  | Axes and pointer; lines with a tooltip       |
| `Legend`, `ChartTooltip`, `ChartTextures`, chart theme               | `chart/`                  |                                              |
| `AppShell`, `Container`                                              | `layout/AppShell.tsx`     | Skip link, header, footer                    |
| `RulesStamp`, `ThemeToggle`                                          | `layout/`                 |                                              |
