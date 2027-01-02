import { animate, useMotionValue, useReducedMotion, type MotionValue } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { transition } from '@/theme/motion';

/** A chart row: its age, and a number or a gap for everything else. */
export type PlotRow = { age: number } & Record<string, number | null | undefined>;

interface Drawn<Row> {
  rows: readonly Row[];
  yTop: number;
}

/** Each row part of the way from its old values to its new ones. A value with no old one is new at once. */
export function mixRows<Row extends { age: number }>(
  from: readonly Row[],
  to: readonly Row[],
  t: number,
): Row[] {
  const before = new Map(from.map((row) => [row.age, row as PlotRow]));
  return to.map((row) => {
    const old = before.get(row.age);
    if (!old) return row;
    const mixed: PlotRow = { ...(row as PlotRow) };
    for (const key in mixed) {
      const a = old[key];
      const b = mixed[key];
      if (typeof a === 'number' && typeof b === 'number') mixed[key] = a + (b - a) * t;
    }
    return mixed as unknown as Row;
  });
}

/**
 * The rows to draw now: when they change, the curves flow from where they are
 * on screen to their new shape, so the eye can follow what moved. A change
 * that arrives midway starts from there. At once under reduced motion.
 */
export function useFlowingRows<Row extends { age: number }>(rows: readonly Row[], yTop: number): Drawn<Row> {
  const reduceMotion = useReducedMotion();
  const [drawn, setDrawn] = useState<Drawn<Row>>({ rows, yTop });
  const latest = useRef(drawn);

  useEffect(() => {
    const from = latest.current;
    if (from.rows === rows) return;
    const draw = (next: Drawn<Row>) => {
      latest.current = next;
      setDrawn(next);
    };
    const controls = animate(0, 1, {
      ...(reduceMotion ? { duration: 0 } : transition.slow),
      onUpdate: (t) =>
        draw(
          t >= 1
            ? { rows, yTop }
            : { rows: mixRows(from.rows, rows, t), yTop: from.yTop + (yTop - from.yTop) * t },
        ),
    });
    return () => controls.stop();
  }, [rows, yTop, reduceMotion]);

  return reduceMotion ? { rows, yTop } : drawn;
}

/** A value that glides to `target` instead of jumping. At once under reduced motion. */
export function useGlide(target: number): MotionValue<number> {
  const reduceMotion = useReducedMotion();
  const value = useMotionValue(target);
  useEffect(() => {
    if (reduceMotion) {
      value.jump(target);
      return;
    }
    const controls = animate(value, target, transition.base);
    return () => controls.stop();
  }, [value, target, reduceMotion]);
  return value;
}
