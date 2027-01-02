import { scaleLinear } from '@visx/scale';

/**
 * Shared chart sizes and encodings.
 *
 * Chart furniture is recessive by rule: a faint grid, one axis line, no tick
 * marks, muted tick text. The data marks are the only saturated things in the
 * plot. Colours are CSS custom properties, so a chart follows a theme change
 * without re-rendering.
 */

export const CHART_FONT_SIZE = 12;

/** Line marks are 2px. Thicker lines read as emphasis and flatten the hierarchy. */
export const LINE_WIDTH = 2;

/** Space around the plot: the left holds compact currency ticks such as "$1.05M" at 360px. */
export const PLOT_MARGIN = { top: 8, right: 12, bottom: 26, left: 52 } as const;

/** About how many lines the y-axis gets: enough to read a height by, few enough to ignore. */
export const GRID_LINES = 3;

/** The top of the y-axis: the first round number above every value. */
export function niceTop(max: number): number {
  return scaleLinear<number>({ domain: [0, Math.max(1, max)], nice: GRID_LINES }).domain()[1]!;
}

/** The dash for a chart's second scenario: the secondary encoding, so no new hue is needed. */
export const SECONDARY_DASH = '6 4';
