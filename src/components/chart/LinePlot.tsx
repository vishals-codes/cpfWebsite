import { LinePath } from '@visx/shape';
import { motion, useTransform } from 'framer-motion';
import { useState, type ReactNode } from 'react';
import { CHART_FONT_SIZE, LINE_WIDTH, niceTop } from './chartTheme';
import type { PayloadEntry } from './ChartTooltip';
import { Plot, type PlotScales } from './Plot';
import { useFlowingRows, useGlide, type PlotRow } from './plotMotion';

/**
 * Lines over age, with a tooltip beside the pointer. A missing value is a gap
 * in the line, not a drop to zero.
 */

export interface PlotLine {
  key: string;
  color: string;
  /** SVG `stroke-dasharray`. Omit for a solid line. */
  dash?: string;
}

export interface LinePlotProps {
  rows: readonly PlotRow[];
  lines: readonly PlotLine[];
  xDomain: readonly [number, number];
  xTicks: readonly number[];
  /** One labelled moment, e.g. age 55. */
  mark?: { age: number; label: string } | undefined;
  /** Where the crosshair rests while nothing is pointed at. */
  restingAge?: number | undefined;
  /** Whole years. */
  onHover?: ((age: number | null) => void) | undefined;
  onSelect?: ((age: number) => void) | undefined;
  tooltip: (age: number, payload: readonly PayloadEntry[]) => ReactNode;
}

export function LinePlot({
  rows,
  lines,
  xDomain,
  xTicks,
  mark,
  restingAge,
  onHover,
  onSelect,
  tooltip,
}: LinePlotProps) {
  const [hoveredAge, setHoveredAge] = useState<number | null>(null);
  const max = Math.max(0, ...rows.flatMap((row) => lines.map(({ key }) => row[key] ?? 0)));
  const drawn = useFlowingRows(rows, niceTop(max));
  const cursorAge = hoveredAge ?? restingAge;
  const hoveredRow = hoveredAge === null ? undefined : rows.find((row) => row.age === hoveredAge);

  return (
    <Plot
      xDomain={xDomain}
      xTicks={xTicks}
      yTop={drawn.yTop}
      onHover={(value) => {
        const age = value === null ? null : Math.round(value);
        setHoveredAge(age);
        onHover?.(age);
      }}
      onSelect={onSelect && ((value) => onSelect(Math.round(value)))}
      overlay={({ x, left, right, top }) => {
        if (!hoveredRow) return null;
        const px = x(hoveredRow.age);
        // On the side with more room, so it never covers the point it describes.
        const side = px < (left + right) / 2 ? { left: px + 12 } : { right: right - px + 24 };
        return (
          <div className="absolute" style={{ top, ...side }}>
            {tooltip(
              hoveredRow.age,
              lines.map(({ key }) => ({ dataKey: key, value: hoveredRow[key] })),
            )}
          </div>
        );
      }}
    >
      {(scales) => (
        <>
          {mark ? (
            <g>
              <line
                x1={scales.x(mark.age)}
                x2={scales.x(mark.age)}
                y1={scales.top}
                y2={scales.bottom}
                stroke="var(--grid)"
              />
              <text
                x={scales.x(mark.age) - 6}
                y={scales.top + 12}
                textAnchor="end"
                fontSize={CHART_FONT_SIZE}
                fill="var(--ink-subtle)"
              >
                {mark.label}
              </text>
            </g>
          ) : null}
          {lines.map(({ key, color, dash }) => (
            <LinePath<PlotRow>
              key={key}
              data={[...drawn.rows]}
              defined={(row) => typeof row[key] === 'number'}
              x={(row) => scales.x(row.age)}
              y={(row) => scales.y(row[key] ?? 0)}
              stroke={color}
              strokeWidth={LINE_WIDTH}
              strokeDasharray={dash}
              strokeLinejoin="round"
            />
          ))}
          {cursorAge === undefined ? null : <Crosshair age={cursorAge} scales={scales} />}
        </>
      )}
    </Plot>
  );
}

function Crosshair({ age, scales }: { age: number; scales: PlotScales }) {
  const x = useTransform(useGlide(age), scales.x);
  return (
    <motion.g style={{ x }}>
      <line y1={scales.top} y2={scales.bottom} stroke="var(--ink)" />
    </motion.g>
  );
}
