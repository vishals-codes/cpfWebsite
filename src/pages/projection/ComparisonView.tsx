import { memo } from 'react';
import { Badge, Money, StatTile } from '@/components/ui';
import type { ProjectionResult } from '@/engine/types';
import { formatMoney } from '@/lib/format';
import { SERIES } from '@/theme/series';
import { comparisonMetric } from './comparisonMetric';
import { headlineFigures, retirementSumContext } from './headlineFigures';
import type { ScenarioId } from './scenarios';

/**
 * Scenarios A and B: one difference statement above the chart, and the two side
 * by side in the key figures tab below it.
 *
 * Wide screens: two columns. Below the `sm` breakpoint the columns stack, A
 * above B, each headed by its name, so at 360px nothing is squeezed and
 * nothing scrolls sideways. The statement comes first in the DOM, so it is
 * also what a screen reader reaches first.
 *
 * Neutral by construction: the statement is the KAN-45 wording, the columns
 * use the same tiles and ink colours, and neither scenario is highlighted as
 * preferred. The only mark is which one the input panel is editing.
 */

export interface ComparisonViewProps {
  resultA: ProjectionResult;
  /** `null` while B's inputs cannot be projected. */
  resultB: ProjectionResult | null;
  active: ScenarioId;
}

/** The one-sentence difference. Above the chart, so a change to either scenario is seen at once. */
export const ComparisonStatement = memo(function ComparisonStatement({
  resultA,
  resultB,
}: Omit<ComparisonViewProps, 'active'>) {
  const metric = resultB ? comparisonMetric(resultA, resultB) : null;
  const statement = !resultB
    ? 'Scenario B cannot be projected with its current inputs, so there is no comparison yet.'
    : metric
      ? metric.sentence
      : 'There is no comparison at 55: one of the projections ends before 55.';

  return (
    <div className="rounded-xl bg-surface p-4 sm:px-6" role="status" aria-live="polite">
      <p className="text-[1.125rem] font-medium leading-snug text-ink" data-numeric>
        {statement}
      </p>
      {metric ? (
        <p className="mt-1 text-[0.875rem] text-ink-muted">
          Scenario A {formatMoney(metric.a)}, scenario B {formatMoney(metric.b)}: all four accounts, once the
          Retirement Account is formed.
        </p>
      ) : null}
    </div>
  );
});

/** Memoised: its props only change when the projection does, not on every keystroke. */
export const ComparisonView = memo(function ComparisonView({
  resultA,
  resultB,
  active,
}: ComparisonViewProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <ScenarioColumn id="a" result={resultA} editing={active === 'a'} />
      {resultB ? <ScenarioColumn id="b" result={resultB} editing={active === 'b'} /> : null}
    </div>
  );
});

function ScenarioColumn({
  id,
  result,
  editing,
}: {
  id: ScenarioId;
  result: ProjectionResult;
  editing: boolean;
}) {
  const name = `Scenario ${id.toUpperCase()}`;
  const figures = headlineFigures(result);
  const { at55 } = figures;
  return (
    <section aria-label={name} className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[0.9375rem] text-ink">{name}</h3>
        {editing ? <Badge tone="neutral">Editing</Badge> : null}
      </div>
      {at55 ? (
        <>
          <StatTile label="Combined balances at 55" value={<Money value={at55.total} />} />
          <StatTile
            label="Retirement Account at 55"
            value={<Money value={at55.retirementAccount} />}
            accent={SERIES.ra.color}
            context={retirementSumContext(at55.retirementAccount, at55.fullRetirementSum, at55.year)}
          />
        </>
      ) : null}
      <StatTile
        label={`Accrued interest owed if sold at ${figures.endAge}`}
        value={<Money value={figures.accruedInterest} />}
        accent={SERIES.accrued.color}
        context={figures.usedCpfForHousing ? undefined : 'No CPF used for housing.'}
      />
    </section>
  );
}
