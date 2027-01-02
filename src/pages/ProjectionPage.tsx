import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Button,
  Callout,
  Card,
  CardBody,
  CardHeader,
  CopyLinkButton,
  Tab,
  TabList,
  TabPanel,
  Tabs,
} from '@/components/ui';
import { Container } from '@/components/layout/AppShell';
import { projectDraft } from '@/engine/project';
import type { MonthStamp, ProjectionResult } from '@/engine/types';
import { INPUT_LIMITS, type FieldError } from '@/engine/validate';
import { formatMonth } from '@/lib/format';
import { CURRENT_RULE_SET, ruleSetById, type RuleSet } from '@/rules';
import { AssumptionsPanel } from './projection/AssumptionsPanel';
import { ComparisonStatement, ComparisonView, type ComparisonViewProps } from './projection/ComparisonView';
import { HeadlineRow } from './projection/HeadlineRow';
import { InputPanel } from './projection/InputPanel';
import { INPUTS_ID, JumpToInputs } from './projection/JumpToInputs';
import { CpfLifeCard } from './projection/CpfLifeCard';
import { ExportPanel } from './projection/ExportPanel';
import { RULES_VERSION_ID, RulesVersionCard } from './projection/RulesVersionCard';
import { SaleSummary } from './projection/SaleSummary';
import { Stage } from './projection/Stage';
import { MonthCard } from './projection/Timeline';
import {
  DEFAULT_FORM,
  errorsByField,
  toDraft,
  type FormErrors,
  type FormField,
  type FormValues,
} from './projection/form';
import { encodeScenariosUrl } from './projection/urlState';
import { ScenarioBar } from './projection/ScenarioBar';
import {
  activeForm,
  changedFields,
  singleScenario,
  updateActive,
  type Scenarios,
} from './projection/scenarios';

/**
 * The projection page: the product's landing view.
 *
 * Layout, and why. One column at every width, so there is one scroll and one
 * reading order, in three parts:
 *
 *   1. Stage: the answer, first. The total, the accounts, the chart and the
 *      age slider that moves them all. The spec's thirty-second criterion is
 *      met by a projection already on screen, not by a form.
 *   2. Inputs: a strip of sliders directly beneath the chart, so dragging one
 *      is seen in the curve above it. Home fields open only with a loan.
 *   3. Detail: everything else, one topic at a time, in tabs. Unselected tabs
 *      stay mounted so links into them work and their state is kept.
 *
 * The page owns the form values and the chosen age. The input panel edits the
 * values, and the projection recomputes on every change; the age only looks up
 * months already computed.
 */

export interface ProjectionPageProps {
  /** The month the projection starts from, supplied by the app so the engine never reads the clock. */
  startMonth: MonthStamp;
  /** The values the panel opens with: the stated defaults unless a test or a shared link says otherwise. */
  initialForm?: FormValues;
  /** Both scenarios, when a shared link carries a B. Takes precedence over `initialForm`. */
  initialScenarios?: Scenarios;
  /** The rule set id the projection opens pinned to; a shared link carries its own. */
  rulesAsAt?: string;
  /** Called when the visitor pins another rule set, so the header stamp can follow. */
  onRulesAsAtChange?: (id: string) => void;
  /** What a shared link carried that could not be used, one sentence each. */
  linkNotices?: readonly string[];
}

export function ProjectionPage({
  startMonth,
  initialForm = DEFAULT_FORM,
  initialScenarios,
  rulesAsAt: initialRulesAsAt = CURRENT_RULE_SET.id,
  onRulesAsAtChange,
  linkNotices = [],
}: ProjectionPageProps) {
  // The pin is the page's, like the inputs: written to the URL with them, so
  // a copied link keeps it.
  const [rulesAsAt, setRulesAsAt] = useState(initialRulesAsAt);
  const pin = useCallback(
    (id: string) => {
      if (!ruleSetById(id)) return;
      setRulesAsAt(id);
      onRulesAsAtChange?.(id);
    },
    [onRulesAsAtChange],
  );
  const [scenarios, setScenarios] = useState<Scenarios>(initialScenarios ?? singleScenario(initialForm));
  // The inputs render from `scenarios`, at full priority, so a keystroke shows
  // at once. The projection and every result render from `deferred`, which
  // React updates at lower priority and abandons if another key arrives
  // first. On a slow phone the results redraw took 50-100ms per keystroke;
  // typing no longer waits for it (KAN-52).
  const deferred = useDeferredValue(scenarios);
  const form = activeForm(scenarios);
  const projectedForm = activeForm(deferred);
  const changed = useMemo(
    () => (scenarios.active === 'b' && scenarios.b ? changedFields(scenarios.a, scenarios.b) : undefined),
    [scenarios],
  );
  const ruleSet = ruleSetById(rulesAsAt) ?? CURRENT_RULE_SET;
  const draft = useMemo(
    () => ({ ...toDraft(projectedForm, startMonth), rulesAsAt }),
    [projectedForm, startMonth, rulesAsAt],
  );

  // The URL is the projection's only memory: every change is written to it,
  // replacing the history entry so Back leaves the page rather than stepping
  // through keystrokes. No storage, no cookie, no server call.
  useEffect(() => {
    const query = encodeScenariosUrl({ scenarios, startMonth, rulesAsAt });
    const { pathname, hash } = window.location;
    window.history.replaceState(window.history.state, '', `${pathname}${query}${hash}`);
  }, [scenarios, startMonth, rulesAsAt]);
  // The engine is pure and well inside its 50ms budget, so the page simply
  // recomputes on every change.
  const outcome = useMemo(() => projectDraft(draft), [draft]);
  const errors = useMemo(() => (outcome.ok ? {} : errorsByField(outcome.errors)), [outcome]);

  // While the inputs cannot be projected, for instance halfway through typing
  // a number, the last projection that could stays on screen, marked as such,
  // rather than the figures vanishing under the visitor's cursor.
  // Kept in state, not a ref: React's documented pattern for remembering a
  // value from an earlier render. Setting it during render is safe because
  // the guard stops once it matches, and React re-renders before painting.
  const [lastResult, setLastResult] = useState<ProjectionResult | null>(null);
  if (outcome.ok && lastResult !== outcome.result) setLastResult(outcome.result);
  const shown = outcome.ok ? outcome.result : lastResult;

  // With a scenario B, the one not being edited is projected too, for the
  // side-by-side view. Its inputs were valid when last edited or decoded.
  // Keyed on that scenario's own inputs, not on both: typing in one scenario
  // must not re-run the engine for the other, which has not changed. On a
  // slow phone that second run is what pushed a keystroke towards 200ms.
  const otherForm = deferred.b ? (deferred.active === 'a' ? deferred.b : deferred.a) : null;
  const other = useMemo(() => {
    if (!otherForm) return null;
    const result = projectDraft({ ...toDraft(otherForm, startMonth), rulesAsAt });
    return result.ok ? result.result : null;
  }, [otherForm, startMonth, rulesAsAt]);
  const comparison = useMemo(
    () =>
      deferred.b && shown
        ? deferred.active === 'a'
          ? { resultA: shown, resultB: other }
          : other
            ? { resultA: other, resultB: shown }
            : null
        : null,
    [deferred.b, deferred.active, shown, other],
  );
  const compare = useMemo(
    () => (comparison?.resultB ? { resultA: comparison.resultA, resultB: comparison.resultB } : undefined),
    [comparison],
  );

  const onChange = useCallback(
    (patch: Partial<FormValues>) => setScenarios((previous) => updateActive(previous, patch)),
    [],
  );

  // The age on show: the one under the pointer while it is over the chart,
  // else the one chosen, else the end of the projection, which is what the
  // title promises. Inputs can move the ends, so it is kept inside them.
  const [chosenAge, setChosenAge] = useState<number | null>(null);
  const [hoveredAge, setHoveredAge] = useState<number | null>(null);
  const lastAge = (shown?.input.endAge ?? INPUT_LIMITS.projectionEndAge) * 12;
  const firstAge = (shown?.input.startAge ?? 0) * 12;
  const ageInMonths = Math.min(lastAge, Math.max(firstAge, hoveredAge ?? chosenAge ?? lastAge));

  const [tab, setTab] = useState<DetailTab>('figures');
  const scenarioLabel = deferred.b ? `Scenario ${deferred.active.toUpperCase()}` : undefined;

  return (
    <Container className="flex flex-col gap-4 py-4 sm:gap-6 sm:py-8">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-8">
        <div className="flex max-w-3xl flex-col gap-1">
          <h1 className="text-[1.625rem] leading-tight text-ink sm:text-[2rem]">
            Your CPF balances, projected to {shown ? shown.input.endAge : INPUT_LIMITS.projectionEndAge}
          </h1>
          <p className="text-[0.875rem] text-ink-muted sm:text-[0.9375rem]">
            An illustrative calculation from published CPF Board parameters and your inputs. It is a
            projection, not advice.
          </p>
        </div>
        {/* One row, so the headline figure starts higher on a phone. */}
        <div className="flex shrink-0 flex-wrap items-start gap-x-4 gap-y-1">
          <CopyLinkButton label="Copy link to this projection" />
          <JumpToInputs />
        </div>
      </header>

      <LinkNotice notices={linkNotices} />
      {ruleSet === CURRENT_RULE_SET ? null : (
        <PinnedRulesNotice pinned={ruleSet} onShowRules={() => flushSync(() => setTab('assumptions'))} />
      )}
      {outcome.ok ? null : <StaleNotice errors={outcome.errors} hasEarlierResult={shown !== null} />}
      {comparison ? <ComparisonStatement {...comparison} /> : null}
      {shown ? (
        <Stage
          result={shown}
          ageInMonths={ageInMonths}
          onAgeChange={setChosenAge}
          onHoverAge={setHoveredAge}
          compare={compare}
          scenarioLabel={scenarioLabel}
        />
      ) : null}
      <InputsRegion
        form={form}
        onChange={onChange}
        errors={errors}
        startMonth={startMonth}
        ruleSet={ruleSet}
        scenarios={scenarios}
        onScenariosChange={setScenarios}
        changed={changed}
      />
      {shown ? (
        <DetailRegion
          result={shown}
          ageInMonths={ageInMonths}
          tab={tab}
          onTabChange={setTab}
          ruleSet={ruleSet}
          onPin={pin}
          comparison={comparison}
          active={deferred.active}
          scenarioLabel={scenarioLabel}
        />
      ) : null}
    </Container>
  );
}

/**
 * Shown when a shared link carried values that could not be used, so the
 * visitor knows the figures are not exactly the ones that were shared.
 * Dismissible: once read, it has done its job.
 */
function LinkNotice({ notices }: { notices: readonly string[] }) {
  const [dismissed, setDismissed] = useState(false);
  if (notices.length === 0 || dismissed) return null;
  return (
    <Callout tone="info" title="Parts of this link could not be used">
      <ul className="list-disc pl-5">
        {notices.map((notice) => (
          <li key={notice}>{notice}</li>
        ))}
      </ul>
      <Button variant="link" size="sm" className="mt-1" onClick={() => setDismissed(true)}>
        Dismiss
      </Button>
    </Callout>
  );
}

/**
 * Shown while the projection is pinned to a rule set older than the latest,
 * usually because the link was made before newer rules were added. Points to
 * the rules version card, which lists what differs. The card is in a tab, so
 * `onShowRules` must have opened it by the time the browser follows the link.
 */
function PinnedRulesNotice({ pinned, onShowRules }: { pinned: RuleSet; onShowRules: () => void }) {
  return (
    <Callout tone="info" title={`Pinned to the CPF rules as at ${pinned.label}`}>
      <p>
        Newer rules, as at {CURRENT_RULE_SET.label}, are available.{' '}
        <a href={`#${RULES_VERSION_ID}`} onClick={onShowRules}>
          See what differs, with sources
        </a>
        .
      </p>
    </Callout>
  );
}

/**
 * Shown while the inputs cannot be projected: says which figures are on
 * screen, and lists every problem in one place, including any beside a field
 * the visitor has not reached yet.
 */
function StaleNotice({
  errors,
  hasEarlierResult,
}: {
  errors: readonly FieldError[];
  hasEarlierResult: boolean;
}) {
  return (
    <Callout
      tone="caution"
      title={
        hasEarlierResult
          ? 'Showing your last complete projection'
          : 'This projection cannot be calculated yet'
      }
    >
      <p>
        {hasEarlierResult
          ? 'The figures below are from your last complete set of inputs. They will update once these are resolved:'
          : 'Resolve these to see a projection:'}
      </p>
      <ul className="mt-1 list-disc pl-5">
        {errors.map((error) => (
          <li key={error.field}>{error.message}</li>
        ))}
      </ul>
    </Callout>
  );
}

/** Memoised: moving the age re-renders the page, and must not re-render the form. */
const InputsRegion = memo(function InputsRegion({
  form,
  onChange,
  errors,
  startMonth,
  ruleSet,
  scenarios,
  onScenariosChange,
  changed,
}: {
  form: FormValues;
  onChange: (patch: Partial<FormValues>) => void;
  errors: FormErrors;
  startMonth: MonthStamp;
  ruleSet: RuleSet;
  scenarios: Scenarios;
  onScenariosChange: (next: Scenarios) => void;
  changed: ReadonlySet<FormField> | undefined;
}) {
  return (
    <section
      id={INPUTS_ID}
      // Focusable only by script, for the jump link above it on narrow screens.
      tabIndex={-1}
      aria-labelledby="inputs-heading"
      className="min-w-0 scroll-mt-24"
    >
      <Card>
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <CardHeader
            as="h2"
            title={<span id="inputs-heading">Your inputs</span>}
            description={`Every figure follows from these. The projection starts in ${formatMonth(startMonth)}.`}
          />
          <ScenarioBar scenarios={scenarios} onChange={onScenariosChange} changedCount={changed?.size ?? 0} />
        </div>
        <CardBody className="mt-6">
          <InputPanel values={form} onChange={onChange} errors={errors} rules={ruleSet} changed={changed} />
        </CardBody>
      </Card>
    </section>
  );
});

type DetailTab = 'figures' | 'month' | 'payouts' | 'assumptions' | 'export';

const DetailRegion = memo(function DetailRegion({
  result,
  ageInMonths,
  tab,
  onTabChange,
  ruleSet,
  onPin,
  comparison,
  active,
  scenarioLabel,
}: {
  result: ProjectionResult;
  ageInMonths: number;
  tab: DetailTab;
  onTabChange: (tab: DetailTab) => void;
  ruleSet: RuleSet;
  onPin: (id: string) => void;
  comparison: Omit<ComparisonViewProps, 'active'> | null;
  active: ComparisonViewProps['active'];
  scenarioLabel?: string | undefined;
}) {
  const hasPayouts = Boolean(result.summary.cpfLife);
  // A change of age can take the payouts away while their tab is open.
  const shownTab = tab === 'payouts' && !hasPayouts ? 'figures' : tab;

  return (
    <section aria-labelledby="results-heading" className="mt-2 flex min-w-0 flex-col gap-3">
      <h2 id="results-heading" className={scenarioLabel ? 'text-[1.125rem] text-ink' : 'sr-only-abs'}>
        {scenarioLabel ? `Detail for ${scenarioLabel}, the scenario being edited` : 'Projection detail'}
      </h2>
      <Tabs value={shownTab} onValueChange={(next) => onTabChange(next as DetailTab)}>
        <TabList label="Projection detail" className="flex-wrap">
          <Tab value="figures">Key figures</Tab>
          <Tab value="month">At age {Math.floor(ageInMonths / 12)}</Tab>
          {hasPayouts ? <Tab value="payouts">CPF LIFE</Tab> : null}
          <Tab value="assumptions">Assumptions</Tab>
          <Tab value="export">Export</Tab>
        </TabList>
        <TabPanel value="figures" keepMounted className="flex flex-col gap-4">
          {comparison ? <ComparisonView {...comparison} active={active} /> : <HeadlineRow result={result} />}
          <SaleSummary result={result} />
        </TabPanel>
        <TabPanel value="month" keepMounted>
          <MonthCard result={result} ageInMonths={ageInMonths} />
        </TabPanel>
        {hasPayouts ? (
          <TabPanel value="payouts" keepMounted>
            <CpfLifeCard result={result} />
          </TabPanel>
        ) : null}
        <TabPanel value="assumptions" keepMounted className="flex flex-col gap-4">
          <AssumptionsPanel result={result} />
          <RulesVersionCard pinned={ruleSet} onPin={onPin} />
        </TabPanel>
        <TabPanel value="export" keepMounted>
          <ExportPanel result={result} ruleSet={ruleSet} scenarioLabel={scenarioLabel} />
        </TabPanel>
      </Tabs>
    </section>
  );
});
