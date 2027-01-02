# CPF Projection Tool

**See where your Singapore CPF savings will be at 65, and what buying a home does to them.**

Enter your age, salary and housing plan. The tool projects every CPF account month by month to retirement, using the rules CPF Board publishes, and links each figure to its source.

![The projection page in dark mode: the projected total and four account balances above a stacked chart, with an age slider beneath it](docs/screenshots/projection-dark.png)

> Illustrative projections only. Not financial advice.

## Features

- **Month-by-month projection.** Covers the Ordinary, Special, MediSave and Retirement Accounts from your current age to 65: contributions, allocation by age band, base and extra interest, the Basic Healthcare Sum cap, and the age-55 transition.
- **Housing built in.** Models HDB or bank loans, the downpayment and instalments paid from CPF, the $20,000 Ordinary Account retention, accrued interest, and what you'd refund to CPF if you sell.
- **Move through the years.** Drag the age slider or point at the chart, and the total and every account follow.
- **Side-by-side scenarios.** Change one thing, such as a cheaper flat or a bank loan, and see the difference at 55 and 65.
- **Explained, not just calculated.** The chart marks every jump (BHS reached, Retirement Account formed, loan repaid) and says why it happened.
- **CPF LIFE estimates.** Monthly payouts from 65 on the Standard and Escalating plans.
- **Sourced and dated.** Each figure links to the CPF Board page it came from. Rules are versioned by date, with a [generated changelog](#rules-changelog) of what changed.
- **Shareable.** The whole projection lives in the URL, pinned to a rules version, so a link shows the same figures whenever it's opened. No account, cookies or server.
- **Export.** Save the projection as a PNG or PDF, with its assumptions and rules date.
- **Accessible.** WCAG 2.2 AA audited, checked with axe in CI, fully keyboard-operable, with light and dark themes.

## Screenshots

<table>
  <tr>
    <td width="66%"><img src="docs/screenshots/chart.png" alt="Stacked balance chart at age 55, with the event there named and an explanation of the change"></td>
    <td width="34%"><img src="docs/screenshots/mobile.png" alt="The projection on a phone"></td>
  </tr>
  <tr>
    <td align="center">Every jump in the balances, explained</td>
    <td align="center">Mobile</td>
  </tr>
</table>

**Comparing two scenarios**

![Scenario A and B side by side, with the difference in combined balances at 55](docs/screenshots/comparison.png)

<a id="rules-changelog"></a>**Rules changelog**

![Every figure that changed between rule sets, with before and after values and source links](docs/screenshots/rules-changelog.png)

## How it works

```
  inputs (URL) ──► validate ──► monthly engine ──► chart, table, headline, CPF LIFE
                                     ▲
                      dated rule sets + escalation assumptions
```

- **Rules as data.** Every rate, ceiling and sum is stored in a dated rule set (`src/rules`), each with its CPF Board source. The engine looks up the set in force for each month, so new rules mean a new file, not a code change.
- **A pure engine.** `src/engine` is plain TypeScript with no React and no clock. It uses whole cents, so it's deterministic and easy to test.
- **Validated at the boundary.** `projectDraft()` returns typed field errors instead of throwing, so the form can show each one beside its field.

The full rule-by-rule reference is in [docs/engine.md](docs/engine.md).

## Quality

|                    |                                                                                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Tests**          | 951 tests across 64 files, checked against CPF Board's worked examples                                                                                                         |
| **Property tests** | [fast-check](https://fast-check.dev) generates inputs across the whole valid range. It checks that money is conserved, no balance goes negative, and results are deterministic |
| **Performance**    | A full two-scenario recomputation (age 22 to 65, monthly) has a 50ms budget, asserted in CI. It takes about 8ms                                                                |
| **Accessibility**  | axe checks light and dark themes in CI. See the [audit](docs/accessibility-audit.md)                                                                                           |
| **CI**             | Typecheck, lint (jsx-a11y, react-hooks, zero warnings), Prettier, tests and build on every push                                                                                |

## Tech stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · visx · Framer Motion · Vitest · fast-check

All computation runs in the browser, with no backend.

## Getting started

Requires Node 22 (see `.nvmrc`).

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command          | What it does                                          |
| ---------------- | ----------------------------------------------------- |
| `npm run dev`    | Dev server. `/design-system` previews every component |
| `npm run build`  | Type-check and production build                       |
| `npm test`       | Run the test suite                                    |
| `npm run lint`   | ESLint, where warnings fail                           |
| `npm run format` | Format with Prettier                                  |
| `npm run bench`  | Engine benchmarks                                     |

## Project structure

```
src/
  rules/        Dated CPF rule sets, sources, escalation assumptions
  engine/       Pure projection engine and its fixtures
  pages/        Projection page, rules changelog, design system preview
  components/   UI primitives, chart, layout
  theme/        Theme provider, motion tokens, data-series colours
docs/
  engine.md            Rule-by-rule engine reference
  design-system.md     Tokens, colour, components
  accessibility-audit.md
  decisions/           Design decisions (housing loans, comparison metric, backend)
```
