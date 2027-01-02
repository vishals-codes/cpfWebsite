import { ParentSize } from '@visx/responsive';
import { scaleLinear } from '@visx/scale';
import type { PointerEvent, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { formatMoneyCompact } from '@/lib/format';
import { CHART_FONT_SIZE, GRID_LINES, PLOT_MARGIN } from './chartTheme';

/**
 * The plot every interactive chart draws in: it measures its container, makes
 * the scales, draws the grid and axes, and turns the pointer into an x value.
 * The marks are `children`, given the scales.
 *
 * Hidden from assistive tech, which reads the summary and the table that
 * `ChartFrame` puts beside it, and never focusable: the keyboard gets the same
 * figures from the slider and the table.
 */

export interface PlotScales {
  x: (value: number) => number;
  y: (value: number) => number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface PlotProps {
  xDomain: readonly [number, number];
  xTicks: readonly number[];
  /** From `niceTop`. */
  yTop: number;
  /** Room kept above the plot, e.g. for a label that follows the pointer. */
  headroom?: number;
  /** Called with the x value under the pointer, and `null` when it leaves. */
  onHover?: (x: number | null) => void;
  /** Called where a click, a tap or a drag ends. */
  onSelect?: (x: number) => void;
  /** HTML drawn over the plot, in the same coordinates. */
  overlay?: (scales: PlotScales) => ReactNode;
  children: (scales: PlotScales) => ReactNode;
}

export function Plot({
  xDomain,
  xTicks,
  yTop,
  headroom = 0,
  onHover,
  onSelect,
  overlay,
  children,
}: PlotProps) {
  return (
    <ParentSize debounceTime={50}>
      {({ width, height }) => {
        const left = PLOT_MARGIN.left;
        const right = width - PLOT_MARGIN.right;
        const top = PLOT_MARGIN.top + headroom;
        const bottom = height - PLOT_MARGIN.bottom;
        if (right <= left || bottom <= top) return null;

        const x = scaleLinear<number>({ domain: [...xDomain], range: [left, right] });
        const y = scaleLinear<number>({ domain: [0, yTop], range: [bottom, top] });
        const scales: PlotScales = { x, y, left, right, top, bottom };

        const valueUnder = (event: PointerEvent<SVGSVGElement>) => {
          const px = event.clientX - event.currentTarget.getBoundingClientRect().left;
          return x.invert(Math.min(right, Math.max(left, px)));
        };

        return (
          <div aria-hidden="true" className="relative">
            <svg
              width={width}
              height={height}
              // Sideways drags scrub the chart; up and down still scroll the page.
              className={cn('block touch-pan-y', onSelect && 'cursor-pointer')}
              onPointerMove={(event) => onHover?.(valueUnder(event))}
              onPointerLeave={() => onHover?.(null)}
              onPointerCancel={() => onHover?.(null)}
              onPointerUp={(event) => {
                if (event.button === 0) onSelect?.(valueUnder(event));
              }}
            >
              {y.ticks(GRID_LINES).map((tick) => (
                <g key={tick}>
                  <line
                    x1={left}
                    x2={right}
                    y1={y(tick)}
                    y2={y(tick)}
                    stroke={tick === 0 ? 'var(--axis)' : 'var(--grid)'}
                  />
                  <text
                    x={left - 8}
                    y={y(tick)}
                    dy="0.32em"
                    textAnchor="end"
                    fontSize={CHART_FONT_SIZE}
                    fill="var(--ink-subtle)"
                  >
                    {formatMoneyCompact(tick)}
                  </text>
                </g>
              ))}
              {xTicks.map((tick) => (
                <text
                  key={tick}
                  x={x(tick)}
                  y={bottom + 18}
                  textAnchor="middle"
                  fontSize={CHART_FONT_SIZE}
                  fill="var(--ink-subtle)"
                >
                  {tick}
                </text>
              ))}
              {children(scales)}
            </svg>
            {overlay ? <div className="pointer-events-none absolute inset-0">{overlay(scales)}</div> : null}
          </div>
        );
      }}
    </ParentSize>
  );
}
