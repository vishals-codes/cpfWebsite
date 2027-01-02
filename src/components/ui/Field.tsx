import { useId, type ReactNode } from 'react';
import { FieldContext } from './fieldContext';
import { cn } from '@/lib/cn';

/**
 * The wiring layer for every form control.
 *
 * `Field` owns the ids and the `aria-describedby` chain so no individual input
 * has to remember to build one. An input placed inside a `Field` picks up its
 * label, hint and error association automatically via context; the same input
 * used outside a `Field` still works and falls back to its own props.
 */

export interface FieldProps {
  label: ReactNode;
  /** Persistent helper text. Never a placeholder — placeholders vanish on type. */
  hint?: ReactNode;
  /** When set, the field renders as invalid and announces the message. */
  error?: ReactNode;
  required?: boolean;
  /** Sits at the end of the label row. Intended for a `SourceLink` or a `Tooltip`. */
  labelAside?: ReactNode;
  /** Hides the label visually but leaves it for screen readers. Use sparingly. */
  labelHidden?: boolean;
  className?: string;
  children: ReactNode;
}

export function Field({
  label,
  hint,
  error,
  required = false,
  labelAside,
  labelHidden = false,
  className,
  children,
}: FieldProps) {
  const controlId = useId();
  const hintId = `${controlId}-hint`;
  const errorId = `${controlId}-error`;

  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');

  return (
    <FieldContext.Provider
      value={{
        controlId,
        describedBy: describedBy || undefined,
        invalid: Boolean(error),
        required,
      }}
    >
      <div className={cn('flex flex-col gap-2', className)}>
        <div
          className={cn(
            'flex flex-wrap items-baseline justify-between gap-x-3 gap-y-2',
            labelHidden && 'sr-only-abs',
          )}
        >
          <label htmlFor={controlId} className="text-[0.875rem] font-medium text-ink">
            {label}
            {required ? (
              <span className="ml-0.5 text-ink-subtle" aria-hidden="true">
                *
              </span>
            ) : null}
          </label>
          {/* The negative margin keeps a chip from pushing its input below its neighbours'. */}
          {labelAside ? <span className="-my-1 shrink-0">{labelAside}</span> : null}
        </div>

        {children}

        {hint ? (
          <p id={hintId} className="text-[0.75rem] leading-snug text-ink-subtle">
            {hint}
          </p>
        ) : null}

        {error ? (
          <p
            id={errorId}
            role="alert"
            className="flex items-start gap-1 text-[0.75rem] leading-snug text-critical-ink"
          >
            <span aria-hidden="true" className="mt-px">
              &#9888;
            </span>
            {error}
          </p>
        ) : null}
      </div>
    </FieldContext.Provider>
  );
}
