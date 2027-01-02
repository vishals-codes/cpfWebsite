// @vitest-environment jsdom
import { fireEvent, render, screen, userEvent, waitFor, within } from '@/test/dom';
import { describe, expect, it } from 'vitest';
import { projectDraft } from '@/engine/project';
import { ProjectionPage } from '@/pages/ProjectionPage';
import { BALANCE_SERIES, SERIES } from '@/theme/series';
import { mixRows } from '@/components/chart';
import { splitAt55, stackPoints, totalAt, yearlyRows } from './balanceData';
import { DEFAULT_FORM, toDraft } from './form';

const START = '2026-10';
const outcome = projectDraft(toDraft(DEFAULT_FORM, START));
if (!outcome.ok) throw new Error('should project');
const { result } = outcome;

const stage = () => screen.getByRole('region', { name: /^Projected balances at/ });
const slider = () => screen.getByRole('slider', { name: 'Age on the timeline' });

describe('the age on the stage', () => {
  it('opens at the end of the projection, and every figure follows the slider', async () => {
    const user = userEvent.setup();
    render(<ProjectionPage startMonth={START} />);
    expect(stage()).toHaveAccessibleName('Projected balances at 65');
    expect(within(stage()).getByText('Closed at 55')).toBeInTheDocument();
    // The account figures are the chart's only legend, so each carries its series colour.
    for (const key of BALANCE_SERIES) {
      const term = within(stage()).getByText(SERIES[key].label, { selector: 'dt' });
      expect(term.querySelector('span')?.style.backgroundColor).toBe(SERIES[key].color);
    }

    slider().focus();
    await user.keyboard('{Home}');
    expect(stage()).toHaveAccessibleName('Projected balances at 30');
    expect(within(stage()).getByText('Opens at 55')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'At age 30' })).toBeInTheDocument();
  });

  it('jumps to an event from its button, and explains it', async () => {
    const user = userEvent.setup();
    render(<ProjectionPage startMonth={START} />);
    await user.click(screen.getByRole('button', { name: /^Retirement Account formed/ }));
    expect(slider()).toHaveValue(String(55 * 12));
    expect(screen.getByRole('region', { name: /^What changed at 55y/ })).toBeInTheDocument();
  });

  it('follows the pointer over the chart, returns when it leaves, and stays where it is clicked', async () => {
    render(<ProjectionPage startMonth={START} />);
    // The chart is drawn once it has been measured.
    const plot = await waitFor(() => {
      const svg = stage().querySelector('svg.touch-pan-y');
      expect(svg).not.toBeNull();
      return svg!;
    });
    // The plot runs from 52 to 788 in an 800px chart, ages 30 to 65.
    const at40 = { clientX: 52 + (10 / 35) * 736, button: 0 };
    fireEvent.pointerMove(plot, at40);
    expect(stage()).toHaveAccessibleName('Projected balances at 40');
    fireEvent.pointerLeave(plot);
    expect(stage()).toHaveAccessibleName('Projected balances at 65');
    fireEvent.pointerUp(plot, at40);
    expect(slider()).toHaveValue(String(40 * 12));
  });

  it('changes the projection from a quick slider, in step with its field', () => {
    render(<ProjectionPage startMonth={START} />);
    const before = stage().textContent;
    fireEvent.change(screen.getByRole('slider', { name: 'Adjust salary' }), { target: { value: '7000' } });
    expect(screen.getByLabelText(/Gross monthly salary/)).toHaveValue('7,000');
    expect(stage().textContent).not.toBe(before);
    expect(screen.getByText(/^Since the last change, at 65: total \+/)).toBeInTheDocument();
  });
});

describe('stacked chart points', () => {
  it('stack to the total at every age', () => {
    const points = stackPoints(result);
    for (const { oa, sa, ma, ra, total } of points) expect(oa + sa + ma + ra).toBeCloseTo(total, 6);
    for (const row of yearlyRows(result)) {
      expect(points.find((point) => point.age === row.age)?.total).toBeCloseTo(row.total, 6);
    }
  });

  it('include the month before 55, so the Special Account closes in one step', () => {
    const points = stackPoints(result);
    const at55 = points.findIndex((point) => point.age === 55);
    expect(points[at55]).toMatchObject({ sa: 0 });
    expect(points[at55 - 1]!.age).toBeCloseTo(55 - 1 / 12, 6);
    expect(points[at55 - 1]!.sa).toBeGreaterThan(0);
    expect(points[at55 - 1]!.ra).toBe(0);
  });

  it('split at 55 into two sides that meet, each with only the accounts of its time', () => {
    const { before, after } = splitAt55(stackPoints(result));
    expect(before.at(-1)!.age).toBe(55);
    expect(after[0]!.age).toBe(55);
    expect(before.every((point) => point.ra === 0)).toBe(true);
    expect(after.every((point) => point.sa === 0)).toBe(true);
  });

  it('give the marker a height between points', () => {
    const point = { oa: 0, sa: 0, ma: 0, ra: 0 };
    const points = [
      { ...point, age: 30, total: 100 },
      { ...point, age: 31, total: 200 },
    ];
    expect(totalAt(points, 30)).toBe(100);
    expect(totalAt(points, 30.25)).toBe(125);
    expect(totalAt(points, 40)).toBe(200);
  });

  it('flow from their old values to their new ones, and appear at once where there was none', () => {
    const from = [{ age: 30, oa: 0, ra: null }];
    const to = [
      { age: 30, oa: 100, ra: 50 },
      { age: 31, oa: 10, ra: 20 },
    ];
    expect(mixRows<{ age: number; oa: number; ra: number | null }>(from, to, 0.5)).toEqual([
      { age: 30, oa: 50, ra: 50 },
      { age: 31, oa: 10, ra: 20 },
    ]);
  });
});
