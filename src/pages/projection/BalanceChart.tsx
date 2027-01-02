import { memo, useEffect, useMemo, useState } from 'react';
import { ChartFrame, ComparisonTooltip, LinePlot, LineStyleKey, SECONDARY_DASH } from '@/components/chart';
import { LiveRegion } from '@/components/ui';
import type { ProjectionResult } from '@/engine/types';
import { BALANCE_SERIES, SERIES } from '@/theme/series';
import { AGE_55, ageTicks, comparisonPoints, scenarioBKey, stackPoints, yearlyRows } from './balanceData';
import { BalanceTable, ComparisonTable } from './BalanceTables';
import { explainers } from './explainers';
import { milestones } from './milestones';
import { projectionChange } from './projectionChange';
import { StackPlot } from './StackPlot';
import { readoutAt } from './timelineState';

/**
 * OA, SA, MA and RA balances over age, with a yearly table as the alternative
 * view.
 *
 * One scenario is drawn as stacked bands, whose top edge is the total (see
 * `StackPlot`). Pointing at the chart moves the chosen age, so the figures
 * around the chart are its tooltip.
 *
 * With a scenario B, both share the chart as lines, since two stacks would hide
 * each other: colour stays with the account, and B is drawn dashed.
 *
 * When the inputs change, the curves flow to their new shape, and a sentence
 * above the chart says how much moved at the end. Under reduced motion they
 * change at once and the sentence carries the change.
 */

export interface BalanceChartProps {
  result: ProjectionResult;
  /** The timeline's age, in months: where the full colour ends. */
  cursorAgeInMonths?: number;
  /** Called with the age under the pointer, in months, and `null` when it leaves. */
  onHoverAge?: (ageInMonths: number | null) => void;
  /** Called with a clicked age, in months: the timeline stays there. */
  onSelectAge?: (ageInMonths: number) => void;
  /**
   * With a scenario B: both scenarios on one chart. `result` is still the
   * scenario being edited, for the crosshair.
   */
  compare?: { resultA: ProjectionResult; resultB: ProjectionResult } | undefined;
}

const SCENARIO_STYLES = [
  { label: 'Scenario A: solid' },
  { label: 'Scenario B: dashed', dash: SECONDARY_DASH },
];

const SCENARIO_LINES = [
  ...BALANCE_SERIES.map((key) => ({ key, color: SERIES[key].color })),
  ...BALANCE_SERIES.map((key) => ({
    key: scenarioBKey(key),
    color: SERIES[key].color,
    dash: SECONDARY_DASH,
  })),
];

const CHART_HEIGHT = 320;
/** How long typing must pause before the change is read out, so each keystroke is not. */
const ANNOUNCE_CHANGE_AFTER_MS = 600;

/** Memoised: typing in the inputs re-renders the page, and must not redraw the chart. */
export const BalanceChart = memo(function BalanceChart({
  result,
  cursorAgeInMonths,
  onHoverAge,
  onSelectAge,
  compare,
}: BalanceChartProps) {
  // The projection on screen before this one, for the change sentence. Held in
  // state, updated during render the way the page keeps its last result.
  const [history, setHistory] = useState({
    current: result,
    before: null as ProjectionResult | null,
    generation: 0,
  });
  if (history.current !== result) {
    setHistory({ current: result, before: history.current, generation: history.generation + 1 });
  }
  const before = compare ? null : history.before;
  const change = before ? projectionChange(before, result) : null;

  // Announced once typing settles, per change: the generation re-announces
  // a change that happens to read the same as the one before.
  const [announcement, setAnnouncement] = useState('');
  const changeText = change?.text;
  useEffect(() => {
    if (!changeText) return;
    const timer = setTimeout(() => setAnnouncement(changeText), ANNOUNCE_CHANGE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [changeText, history.generation]);

  // Kept between renders: moving the pointer re-renders the chart for each age
  // it passes, and the curves flow only when these change.
  const { rowsA, rowsB, compared } = useMemo(() => {
    const rowsA = yearlyRows(compare ? compare.resultA : result);
    const rowsB = compare ? yearlyRows(compare.resultB) : [];
    return { rowsA, rowsB, compared: compare ? comparisonPoints(rowsA, rowsB) : [] };
  }, [result, compare]);
  const stacked = useMemo(() => stackPoints(result), [result]);
  const events = useMemo(() => explainers(result), [result]);

  const inputs = compare ? [compare.resultA.input, compare.resultB.input] : [result.input];
  const startAge = Math.min(...inputs.map((input) => input.startAge));
  const endAge = Math.max(...inputs.map((input) => input.endAge));
  const shows55 = startAge <= AGE_55 && AGE_55 <= endAge;

  const summary = [
    `Projected Ordinary, Special, MediSave and Retirement Account balances from age ${startAge} to ${endAge}`,
    compare
      ? ', scenario A as solid lines and scenario B as dashed lines in the same account colours'
      : ', stacked so the top edge is the total',
    '.',
    shows55 ? ' At 55 the Special Account closes and the Retirement Account opens.' : '',
  ].join('');

  const cursor = cursorAgeInMonths === undefined ? null : readoutAt(result, cursorAgeInMonths);
  const shared = {
    xDomain: [startAge, endAge] as const,
    xTicks: ageTicks(startAge, endAge),
    onHover: (age: number | null) => onHoverAge?.(age === null ? null : age * 12),
    onSelect: onSelectAge && ((age: number) => onSelectAge(age * 12)),
  };

  return (
    <ChartFrame
      // Said by the line beside the view tabs, so the plot starts higher.
      title={<span className="sr-only-abs">Account balances by age</span>}
      summary={summary}
      summaryVisible={false}
      height={CHART_HEIGHT}
      className="bg-transparent p-0 sm:p-0"
      legend={
        // The accounts' colours are keyed by the figures above the chart.
        <div>
          {compare ? (
            <LineStyleKey label="Scenarios" items={SCENARIO_STYLES} />
          ) : (
            <p className="text-[0.875rem] text-ink-muted" data-numeric>
              {change?.text ?? (
                <>
                  Balances by age
                  {/* Not on a phone, where it would wrap and push the chart down. */}
                  <span className="hidden sm:inline">. Drag the slider to move through them.</span>
                </>
              )}
            </p>
          )}
          <LiveRegion>{announcement}</LiveRegion>
        </div>
      }
      renderTable={({ visible }) =>
        compare ? (
          <ComparisonTable rowsA={rowsA} rowsB={rowsB} visible={visible} />
        ) : (
          <BalanceTable rows={rowsA} visible={visible} milestones={milestones(result)} />
        )
      }
    >
      {compare ? (
        <LinePlot
          {...shared}
          rows={compared}
          lines={SCENARIO_LINES}
          mark={shows55 ? { age: AGE_55, label: 'Age 55' } : undefined}
          restingAge={cursorAgeInMonths === undefined ? undefined : cursorAgeInMonths / 12}
          tooltip={(age, payload) => (
            <ComparisonTooltip
              active
              payload={payload}
              label={age}
              series={BALANCE_SERIES}
              secondKey={scenarioBKey}
            />
          )}
        />
      ) : (
        <StackPlot
          {...shared}
          points={stacked}
          events={events}
          cursor={cursor ? { ageInMonths: cursor.ageInMonths, total: cursor.total } : undefined}
        />
      )}
    </ChartFrame>
  );
});
