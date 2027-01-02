import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  DefinitionList,
  LiveRegion,
  Money,
  Percent,
  Slider,
  SourceLink,
} from '@/components/ui';
import type { ProjectionResult } from '@/engine/types';
import { cn } from '@/lib/cn';
import { formatAgeMonths, formatMoney, formatPercent, formatMonth } from '@/lib/format';
import { BALANCE_SERIES, SERIES } from '@/theme/series';
import { ACCOUNT_OF } from './balanceData';
import { crossed, explainers, type Explainer } from './explainers';
import { ageInWords } from './milestones';
import { nextAgeInMonths, readoutAt, timelineMarks, type TimelineReadout } from './timelineState';

/**
 * The age scrubber under the chart, and the events along it.
 *
 * Keys: arrows step a year, Shift+arrows a month, Page Up/Down five years,
 * Home/End the ends. Everything it drives is a lookup into the computed months,
 * so dragging never re-runs the engine. The live region waits for the thumb to
 * settle before announcing, so a screen reader is not flooded mid-drag.
 *
 * Moving the slider past a jump in the balances opens a short explainer of
 * the rule behind it (see `explainers.ts`), and so does its button, which sends
 * the chart's marker to it. Pointing at the chart also moves the age, but opens nothing: an explainer appearing for every hover
 * would be noise. The explainer is read out with the readout once the slider
 * settles, and never takes focus.
 */

const ANNOUNCE_AFTER_MS = 400;

export interface TimelineProps {
  result: ProjectionResult;
  ageInMonths: number;
  onAgeChange: (ageInMonths: number) => void;
}

export function Timeline({ result, ageInMonths, onAgeChange }: TimelineProps) {
  const min = result.input.startAge * 12;
  const max = result.input.endAge * 12;
  const readout = readoutAt(result, ageInMonths);
  const [announcement, setAnnouncement] = useState('');
  const list = useMemo(() => explainers(result), [result]);
  // Kept with the projection it came from, so a change of inputs closes it.
  const [opened, setOpened] = useState<{ result: ProjectionResult; explainer: Explainer } | null>(null);
  const explainer = opened?.result === result ? opened.explainer : null;
  // Read out once, with the next settled readout, then not again.
  const unannounced = useRef<Explainer | null>(null);

  useEffect(() => {
    if (!readout) return;
    const timer = setTimeout(() => {
      const fresh = unannounced.current;
      unannounced.current = null;
      setAnnouncement(spoken(readout) + (fresh ? ` What changed: ${fresh.text}` : ''));
    }, ANNOUNCE_AFTER_MS);
    return () => clearTimeout(timer);
    // The readout is derived from these; depending on the object would re-fire every render.
    // `explainer` is here so a button pressed at its own age is still read out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, ageInMonths, explainer]);

  const open = (next: Explainer) => {
    setOpened({ result, explainer: next });
    unannounced.current = next;
  };

  /** Every slider move goes through here, so passing a jump opens its explainer. */
  const move = (next: number) => {
    const hit = crossed(list, ageInMonths, next);
    if (hit) open(hit);
    onAgeChange(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const next = nextAgeInMonths(ageInMonths, event.key, { shift: event.shiftKey, min, max });
    if (next === null) return;
    event.preventDefault();
    move(next);
  };

  // The moments the projection changes course, marked on the track.
  const marks = timelineMarks(result).filter((mark) => mark.value >= min && mark.value <= max);

  return (
    <div className="flex flex-col gap-4">
      <Slider
        aria-label="Age on the timeline"
        // Lines the thumb up with the chart's plot above it: the y-axis on the
        // left and the chart's margin on the right, each less half a thumb.
        className="pr-[2px] pl-[42px]"
        value={ageInMonths}
        onValueChange={move}
        onKeyDown={onKeyDown}
        min={min}
        max={max}
        step={1}
        valueLabel={
          readout ? `Age ${formatAgeMonths(ageInMonths)}, ${formatMonth(readout.month)}` : undefined
        }
        ticks={marks.length > 0 ? marks : undefined}
      />
      {list.length > 0 ? (
        <ol aria-label="What happens along the way" className="flex flex-wrap gap-2">
          {list.map((each, index) => {
            const current = explainer === each;
            return (
              <li key={`${each.kind}-${each.ageInMonths}-${index}`}>
                <button
                  type="button"
                  aria-pressed={current}
                  onClick={() => {
                    open(each);
                    onAgeChange(each.ageInMonths);
                  }}
                  className={cn(
                    'rounded-md px-3 py-2 text-left text-[0.875rem] leading-tight font-medium text-ink',
                    'transition-colors duration-100',
                    current ? 'bg-surface-3' : 'bg-surface-2 hover:bg-surface-3',
                  )}
                >
                  {each.title} {/* On its own line, so five events fit one row on a desktop. */}
                  <span className="block font-normal text-ink-muted" data-numeric>
                    at {formatAgeMonths(each.ageInMonths)}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      ) : null}
      {explainer ? <ExplainerPanel explainer={explainer} onClose={() => setOpened(null)} /> : null}
      <LiveRegion>{announcement}</LiveRegion>
    </div>
  );
}

function spoken(readout: TimelineReadout): string {
  const parts = [
    `Age ${formatAgeMonths(readout.ageInMonths)}.`,
    `Total balances ${formatMoney(readout.total)}.`,
  ];
  if (readout.contributionRate !== null)
    parts.push(`Contribution rate ${formatPercent(readout.contributionRate, 1)}.`);
  if (readout.housing) parts.push(`Owed to CPF on sale ${formatMoney(readout.housing.refundable)}.`);
  return parts.join(' ');
}

/**
 * The rule behind a jump the slider just passed. A labelled region rather than
 * a floating overlay: it sits below the slider and the buttons, so neither
 * moves under the pointer, and it reads in order after them.
 */
function ExplainerPanel({ explainer, onClose }: { explainer: Explainer; onClose: () => void }) {
  const title = `What changed at ${formatAgeMonths(explainer.ageInMonths)}: ${explainer.title}`;
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-2 rounded-lg bg-surface-2 p-4 text-[0.875rem] leading-relaxed text-ink"
    >
      <h3>{title}</h3>
      <p className="max-w-3xl">{explainer.text}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {explainer.sourceId ? (
          <SourceLink
            sourceId={explainer.sourceId}
            subject={`the change at ${formatAgeMonths(explainer.ageInMonths)}, ${explainer.title}`}
            variant="chip"
          />
        ) : null}
        <Button variant="link" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
    </section>
  );
}

/**
 * What was going in, and what a home had used, in the month at the chosen age.
 * The balances themselves are beside the chart, so they are not repeated here.
 */
export function MonthCard({ result, ageInMonths }: { result: ProjectionResult; ageInMonths: number }) {
  const readout = readoutAt(result, ageInMonths);
  if (!readout) return null;
  const { allocationShares, housing } = readout;

  return (
    <Card>
      <CardHeader
        as="h3"
        title={`The month you are ${ageInWords(ageInMonths)}`}
        description={`${formatMonth(readout.month)}. Move the slider or point at the chart to change the age.`}
      />
      <CardBody className="grid grid-cols-1 gap-x-10 gap-y-6 md:grid-cols-2">
        <section aria-label="Rates this month" className="flex flex-col gap-1">
          <h4 className="text-[0.9375rem] text-ink">Going into CPF</h4>
          {readout.contributionRate === null || !allocationShares ? (
            <p className="text-[0.875rem] text-ink-muted">No wages subject to CPF this month.</p>
          ) : (
            <DefinitionList
              items={[
                {
                  term: 'Contribution, of wage',
                  value: <Percent value={readout.contributionRate} digits={1} />,
                },
                { term: 'Employee', value: <Percent value={readout.employeeRate ?? 0} digits={1} /> },
                { term: 'Employer', value: <Percent value={readout.employerRate ?? 0} digits={1} /> },
                ...BALANCE_SERIES.filter((key) => allocationShares[ACCOUNT_OF[key]] > 0).map((key) => ({
                  term: `To ${SERIES[key].label}`,
                  value: <Percent value={allocationShares[ACCOUNT_OF[key]]} digits={1} />,
                  swatch: SERIES[key].color,
                })),
              ]}
            />
          )}

          {readout.bonus ? (
            <>
              <h4 className="mt-3 text-[0.9375rem] text-ink">Bonus this month</h4>
              <DefinitionList
                items={[
                  { term: 'Bonus paid', value: formatMoney(readout.bonus.paid) },
                  { term: 'Subject to CPF', value: formatMoney(readout.bonus.subjectToCpf) },
                  { term: 'CPF on the bonus', value: formatMoney(readout.bonus.contribution) },
                ]}
              />
            </>
          ) : null}
        </section>

        <section aria-label="Housing this month" className="flex flex-col gap-1">
          <h4 className="text-[0.9375rem] text-ink">CPF used for a home</h4>
          {housing ? (
            <DefinitionList
              items={[
                { term: 'CPF used for housing', value: <Money value={housing.principalUsed} /> },
                {
                  term: 'Accrued interest',
                  value: <Money value={housing.accruedInterest} />,
                  swatch: SERIES.accrued.color,
                },
                { term: 'Refundable on sale', value: <Money value={housing.refundable} /> },
              ]}
            />
          ) : (
            <p className="text-[0.875rem] text-ink-muted">No CPF used for housing by this age.</p>
          )}

          {readout.voluntaryRefund ? (
            <>
              <h4 className="mt-3 text-[0.9375rem] text-ink">Voluntary refund this month</h4>
              <DefinitionList
                items={[
                  { term: 'Paid back into CPF', value: formatMoney(readout.voluntaryRefund.refunded) },
                  { term: 'Reduced the CPF used', value: formatMoney(readout.voluntaryRefund.toPrincipal) },
                  {
                    term: 'Reduced accrued interest',
                    value: formatMoney(readout.voluntaryRefund.toInterest),
                  },
                  { term: 'Still owed on sale', value: formatMoney(readout.voluntaryRefund.refundableAfter) },
                ]}
              />
            </>
          ) : null}
        </section>
      </CardBody>
    </Card>
  );
}
