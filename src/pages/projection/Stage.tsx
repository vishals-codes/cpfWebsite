import { memo } from 'react';
import { Money } from '@/components/ui';
import type { ProjectionResult } from '@/engine/types';
import { cn } from '@/lib/cn';
import { formatMonth } from '@/lib/format';
import { BALANCE_SERIES, SERIES, type BalanceSeriesKey } from '@/theme/series';
import { ACCOUNT_OF, AGE_55 } from './balanceData';
import { BalanceChart, type BalanceChartProps } from './BalanceChart';
import { ageInWords } from './milestones';
import { Timeline } from './Timeline';
import { readoutAt } from './timelineState';

/**
 * The centre of the page: the total and the four accounts at one age, the chart
 * they come from, and the slider that moves that age. Pointing at the chart or
 * dragging the slider changes every figure here at once.
 *
 * It opens at the end of the projection, which is what the page title promises.
 * The account figures are also the chart's legend, so they carry its swatches and
 * no colour of their own.
 */
export const Stage = memo(function Stage({
  result,
  ageInMonths,
  onAgeChange,
  onHoverAge,
  compare,
  scenarioLabel,
}: {
  result: ProjectionResult;
  ageInMonths: number;
  onAgeChange: (ageInMonths: number) => void;
  onHoverAge: (ageInMonths: number | null) => void;
  compare: BalanceChartProps['compare'];
  scenarioLabel?: string | undefined;
}) {
  const readout = readoutAt(result, ageInMonths);
  if (!readout) return null;

  return (
    <section
      aria-labelledby="headline-heading"
      className="flex min-w-0 flex-col gap-3 rounded-xl bg-surface p-4 sm:gap-4 sm:p-6"
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(17rem,1fr)_minmax(0,2.4fr)] lg:items-center lg:gap-8">
        <div className="flex flex-col gap-1">
          <h2 id="headline-heading" className="text-[0.9375rem] font-normal text-ink-muted">
            {scenarioLabel ? `${scenarioLabel}: projected` : 'Projected'} balances at{' '}
            {ageInWords(ageInMonths)}
          </h2>
          <p className="text-[2.75rem] leading-none font-medium tracking-tight text-ink sm:text-[3.5rem]">
            <Money value={readout.total} />
          </p>
          <p className="text-[0.875rem] text-ink-muted">All accounts, {formatMonth(readout.month)}</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-4 sm:gap-x-4">
          {BALANCE_SERIES.map((key) => {
            const absent = absence(key, ageInMonths);
            return (
              <div
                key={key}
                className="flex min-w-0 flex-col justify-between border-l border-line pl-2 sm:pl-4"
              >
                <dt className="flex items-start gap-2 text-[0.875rem] leading-tight text-ink-muted">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 size-3 shrink-0 rounded-xs"
                    style={{ backgroundColor: SERIES[key].color }}
                  />
                  {SERIES[key].label}
                </dt>
                {/* One fixed height: rolling digits are taller than words, and would sit off their line. */}
                <dd
                  className={cn(
                    'flex h-9 items-center text-[1.25rem] leading-none font-medium',
                    absent ? 'text-ink-subtle' : 'text-ink',
                  )}
                >
                  {absent ?? <Money value={readout.balances[ACCOUNT_OF[key]]} />}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
      <BalanceChart
        result={result}
        compare={compare}
        cursorAgeInMonths={ageInMonths}
        onHoverAge={onHoverAge}
        onSelectAge={onAgeChange}
      />
      <Timeline result={result} ageInMonths={ageInMonths} onAgeChange={onAgeChange} />
    </section>
  );
});

/** Said in place of a zero for an account that does not exist at this age. */
function absence(key: BalanceSeriesKey, ageInMonths: number): string | null {
  if (key === 'sa' && ageInMonths >= AGE_55 * 12) return 'Closed at 55';
  if (key === 'ra' && ageInMonths < AGE_55 * 12) return 'Opens at 55';
  return null;
}
