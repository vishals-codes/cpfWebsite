import { Area, LinePath } from '@visx/shape';
import { motion, useTransform } from 'framer-motion';
import { useId } from 'react';
import { LINE_WIDTH, niceTop, Plot, useFlowingRows, useGlide, type PlotScales } from '@/components/chart';
import { formatAgeMonths, formatMoney } from '@/lib/format';
import { BALANCE_SERIES, SERIES, type BalanceSeriesKey } from '@/theme/series';
import { splitAt55, totalAt, type StackPoint } from './balanceData';
import { eventNear, type Explainer } from './explainers';

/**
 * One scenario as stacked bands: a light tint per account with a crisp line on
 * top, so the highest line is the total.
 *
 * A marker glides along that line to the chosen age, with the age and total in
 * a label above it, and everything after it is faded. Events are only small
 * dots on the line; one is named in the label when the marker reaches it, so
 * the plot is never crowded with names.
 */

/** Room above the plot for the marker's label, so it never covers the bands. */
const LABEL_ROOM = 44;

const isBefore55: Record<BalanceSeriesKey, readonly boolean[]> = {
  oa: [true, false],
  ma: [true, false],
  sa: [true],
  ra: [false],
};

/** Where a band starts and ends at a point: the accounts beneath it, and those plus its own. */
function band(point: StackPoint, key: BalanceSeriesKey): [number, number] {
  let from = 0;
  for (const below of BALANCE_SERIES) {
    if (below === key) break;
    from += point[below];
  }
  return [from, from + point[key]];
}

export interface StackPlotProps {
  points: readonly StackPoint[];
  events: readonly Explainer[];
  xDomain: readonly [number, number];
  xTicks: readonly number[];
  /** The marker's age, in months, and the total then. */
  cursor?: { ageInMonths: number; total: number } | undefined;
  /** Whole years. */
  onHover?: ((age: number | null) => void) | undefined;
  onSelect?: ((age: number) => void) | undefined;
}

export function StackPlot({ points, events, xDomain, xTicks, cursor, onHover, onSelect }: StackPlotProps) {
  const id = useId();
  const drawn = useFlowingRows(points, niceTop(Math.max(...points.map((point) => point.total))));
  const { before, after } = splitAt55(drawn.rows);
  const age = useGlide((cursor?.ageInMonths ?? xDomain[1] * 12) / 12);

  const marks = BALANCE_SERIES.flatMap((key) =>
    isBefore55[key].map((early) => ({ key, early, rows: early ? before : after })),
  ).filter(({ rows }) => rows.length > 0);

  return (
    <Plot
      xDomain={xDomain}
      xTicks={xTicks}
      yTop={drawn.yTop}
      headroom={LABEL_ROOM}
      onHover={onHover && ((value) => onHover(value === null ? null : Math.round(value)))}
      onSelect={onSelect && ((value) => onSelect(Math.round(value)))}
      overlay={
        cursor &&
        ((scales) => (
          <MarkerLabel
            age={age}
            scales={scales}
            text={`${formatAgeMonths(cursor.ageInMonths)} · ${formatMoney(cursor.total)}`}
            event={eventNear(events, cursor.ageInMonths)?.title}
          />
        ))
      }
    >
      {(scales) => (
        <>
          <defs>
            {BALANCE_SERIES.map((key) => (
              <linearGradient key={key} id={`${id}-${key}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={SERIES[key].color} stopOpacity={0.34} />
                <stop offset="100%" stopColor={SERIES[key].color} stopOpacity={0.1} />
              </linearGradient>
            ))}
          </defs>
          {marks.map(({ key, early, rows }) => (
            <Area<StackPoint>
              key={`${key}-${early}`}
              data={rows}
              x={(point) => scales.x(point.age)}
              y0={(point) => scales.y(band(point, key)[0])}
              y1={(point) => scales.y(band(point, key)[1])}
              fill={`url(#${id}-${key})`}
            />
          ))}
          {marks.map(({ key, early, rows }) => (
            <LinePath<StackPoint>
              key={`${key}-${early}`}
              data={rows}
              x={(point) => scales.x(point.age)}
              y={(point) => scales.y(band(point, key)[1])}
              stroke={SERIES[key].color}
              strokeWidth={LINE_WIDTH}
              strokeLinejoin="round"
            />
          ))}
          {cursor ? <Ahead age={age} scales={scales} /> : null}
          {events.map((event, index) => {
            const at = event.ageInMonths / 12;
            return (
              <circle
                key={`${event.kind}-${event.ageInMonths}-${index}`}
                cx={scales.x(at)}
                cy={scales.y(totalAt(drawn.rows, at))}
                r={3.5}
                fill="var(--surface)"
                stroke="var(--ink-muted)"
                strokeWidth={1.5}
              />
            );
          })}
          {cursor ? <Marker age={age} scales={scales} rows={drawn.rows} /> : null}
        </>
      )}
    </Plot>
  );
}

type Glide = ReturnType<typeof useGlide>;

/** Fades what is still ahead of the marker. */
function Ahead({ age, scales }: { age: Glide; scales: PlotScales }) {
  const x = useTransform(age, scales.x);
  return (
    <motion.g style={{ x }}>
      <rect
        y={scales.top - 2}
        width={scales.right - scales.left}
        // Past the axis by a line's width, or an account at $0 stays bright.
        height={scales.bottom - scales.top + 2 + LINE_WIDTH}
        fill="var(--surface)"
        fillOpacity={0.6}
      />
    </motion.g>
  );
}

function Marker({ age, scales, rows }: { age: Glide; scales: PlotScales; rows: readonly StackPoint[] }) {
  const x = useTransform(age, scales.x);
  const y = useTransform(age, (at) => scales.y(totalAt(rows, at)));
  return (
    <>
      <motion.g style={{ x }}>
        <line y1={scales.top - 8} y2={scales.bottom} stroke="var(--ink)" />
      </motion.g>
      <motion.g style={{ x, y }}>
        <circle r={6} fill="var(--ink)" stroke="var(--surface)" strokeWidth={2} />
      </motion.g>
    </>
  );
}

/** Above the plot and centred on the marker, easing to one side so it stays inside at either end. */
function MarkerLabel({
  age,
  scales,
  text,
  event,
}: {
  age: Glide;
  scales: PlotScales;
  text: string;
  event: string | undefined;
}) {
  const x = useTransform(age, scales.x);
  const shift = useTransform(x, [scales.left, scales.right], ['0%', '-100%']);
  return (
    <motion.div className="absolute top-0 left-0" style={{ x }}>
      <motion.div
        className="flex h-11 w-max flex-col justify-end pb-1 text-[0.75rem] leading-tight text-ink"
        style={{ x: shift }}
      >
        {event ? <span className="font-medium">{event}</span> : null}
        <span className={event ? 'text-ink-muted' : 'font-medium'} data-numeric>
          {text}
        </span>
      </motion.div>
    </motion.div>
  );
}
