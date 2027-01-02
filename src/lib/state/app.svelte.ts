/*
 * The page's single state object, `app`, built on Svelte 5 runes. Import it anywhere:
 *
 *   import { app } from '$lib/state/app.svelte';   (relative path: src/lib/state/app.svelte.ts)
 *
 * PUBLIC SURFACE (other components code against this; keep it stable)
 *
 * Reactive state (read in markup or $derived; write `plan` fields directly, e.g. app.plan.portfolio = 2e6)
 *   app.plan            Plan (deep-reactive). Rates are decimals. Edit fields in place.
 *   app.strategy        RuleName: the strategy shown. Set with app.setStrategy(r). app.rate is the starting
 *                         rate shared by the fixed, Vanguard and Guyton-Klinger rules (here and compared).
 *   app.combined        true when the strategy shown is base and bonus.
 *   app.firstYear       { spend, withdrawal } of year one under the strategy shown, derived synchronously.
 *   app.mode            'explore' | 'january'. Set with app.setMode(m).
 *   app.year            "This year" (new Date().getFullYear()), fixed for the session.
 *   app.active          { id: string | null, name: string, source: PlanSource }
 *                         id: the saved plan being edited, or null for an unsaved plan.
 *                         source: 'defaults' | 'saved' | 'link' | 'file' | 'working'.
 *   app.dirty           true when the plan differs from what was last loaded or saved.
 *   app.unsaved         true when there is something to save: dirty, or a plan opened from a link
 *                         or file that has never been saved.
 *   app.earnings        EarningsRecords for the open plan (pasted SS records; device only).
 *   app.compareWithId   string | null: the saved plan chosen for "compare two plans".
 *   app.savedPlans      PlanSummary[]: saved plans, newest first (refreshes after every action here).
 *   app.storageNote     string | null: shown when browser storage does not work (private mode).
 *   app.notices         { level: 'info' | 'caution', text: string }[]: messages from loading
 *                         (link repaired, storage unreadable...). app.dismissNotice(i).
 *   app.loadWarnings    PlanWarning[] from the last load (link, file, saved plan).
 *   app.market          MarketMeta: dated defaults (value, asOf, source, url, note, stale) for
 *                         capeUS, capeEx, bondReturn, lastYearInflation; plus asOf of the file.
 *   app.thisYear        PlanThisYear, derived synchronously: planThisYear(plan, { january: mode === 'january' }).
 *                         Uses app.resolved, so it follows the worked-out floor once that is in.
 *   app.floorSource     'off' | 'worked-out' | 'carried' | 'own': where the floor comes from.
 *   app.resolved        The plan with its floor filled in: the worked-out one from the last finished run, last
 *                         year's base carried forward, or the typed one. Read this, not app.plan, for any
 *                         figure that depends on the floor. Never write it back to app.plan.
 *   app.floorKnown      false until the first worked-out floor is in; show "…" for base and bonus until then.
 *   app.floor           The floor in effect, real $ (0 when the floor is off). Base and bonus only.
 *   app.calculatedReturn  The calculated assumed return before fees (rGross with no override), decimal.
 *
 * Async result slots, each { status: 'idle' | 'running' | 'ready' | 'error', data, error }.
 * While a recalculation runs, `data` keeps the previous answer (status 'running').
 *   app.sim             Slot<SimBundle>: always kept up to date (short debounce after edits).
 *   app.paths           Slot<PathsBundle>: every start year for the picture at the top. Not debounced:
 *                         one request runs at a time and the latest plan follows, so bars track a drag.
 *   app.fixedCosts      Slot<FixedCostsBundle>: the most fixed costs if returns were worse. Runs while the
 *                         floor is worked out.
 *   app.compare         Slot<CompareBundle>: computed after app.ensureCompare(options?).
 *   app.replay          Slot<PathResult | null>: computed after app.ensureReplay(startYear).
 *   app.solver          Slot<SolverBundle>: computed after app.ensureSolver() (safe floor) and/or
 *                         app.ensurePortfolioForFloor(floor).
 *   Once asked for, a lazy slot keeps following plan edits. app.releaseX() stops that.
 *
 * Actions
 *   app.start()                 Called once by App.svelte: reads a #p= link, else the working copy,
 *                               else defaults; then starts autosave and recalculation.
 *   app.setMode(mode)            'january' also picks base and bonus, the only strategy it applies to.
 *   app.setStrategy(rule), app.setRate(rate)
 *   app.resetToDefaults()       Fresh default plan, unsaved, keeps the mode.
 *   app.replacePlan(plan, opts?) Swap in a plan (sanitised). opts: { name?, source?, id?, markClean? }.
 *   app.loadPlan(record)        Open a SavedPlan.
 *   app.setPlanFromLink(decoded) Open a decoded link (DecodedLink) as an unsaved "shared plan".
 *   app.saveCurrent(name?)      Save the open plan: updates the active saved plan, or creates one.
 *   app.saveAsNew(name)         Always creates a new saved plan from the open one.
 *   app.refreshSaved()          Re-read the saved-plan list.
 *   app.setEarnings(person, text | null)  Keep or clear a pasted earnings record (never in links).
 *   app.setFloor(amount)        Type a floor of your own (it is then no longer worked out).
 *   app.floorBackToDefault()    The floor is worked out again.
 *   app.setActiveName(name)     Rename the open plan on the page (the store is renamed separately).
 *   app.detachActive()          The open plan's saved record is gone (deleted): it becomes an unsaved
 *                               plan with the same inputs, marked unsaved until it is saved again.
 *   app.attachTo(record)        Link the open plan to a saved record again (undo of a delete) without
 *                               changing its inputs; edits since then show as unsaved.
 *   app.prefill(apply)          Fill in values the page supplies (January's published inflation, last
 *                               year's base from the log). `apply` must only fill empty fields; it runs
 *                               on the plan and on the saved baseline, so it never marks a plan unsaved.
 *   app.store                   The PlanStore (src/lib/persist/storage.ts) for anything else.
 *   app.engine                  The EngineClient, for one-off requests in a slot of your own.
 */
import { untrack } from 'svelte';
import { MARKET_DEFAULTS, staleMarketValues } from '../../engine/market';
import type { DatedValue } from '../../engine/market';
import { carriedFloor, defaultPlan, effectiveFloor, floorSource, planThisYear, planToEngine, sanitizePlan, withFloor } from '../../engine/plan';
import type { FloorSource, Plan, PlanThisYear, PlanWarning } from '../../engine/plan';
import { simulateFixed } from '../../engine/simulate';
import type { PathResult, RuleName, SolverResult } from '../../engine/types';
import { estimateReturn } from '../../engine/components';
import { decodeFragment, fragmentValue } from '../persist/link';
import { cleanRate, cleanStrategy, DEFAULT_RATE } from '../persist/strategy';
import { ruleChangeNotice } from '../persist/ruleChange';
import { CHANGELOG_URL } from '../site';
import type { DecodedLink } from '../persist/link';
import { createPlanStore } from '../persist/storage';
import type { EarningsRecords, Mode, PlanSource, PlanStore, PlanSummary, SavedPlan } from '../persist/storage';
import { createEngineClient } from '../worker/client';
import type { EngineClient } from '../worker/client';
import type { CompareBundle, CompareRequestOptions, FixedCostsBundle, PathsBundle, PortfolioForFloorBundle, SimBundle } from '../worker/protocol';

export type { Mode, PlanSource };

export type SlotStatus = 'idle' | 'running' | 'ready' | 'error';
export interface Slot<T> {
  status: SlotStatus;
  data: T | null;
  error: string | null;
}

export interface SolverBundle {
  /** Highest floor that never failed, or null until asked for. */
  safeFloor: SolverResult | null;
  /** Portfolio needed for a floor, or null until asked for. */
  portfolioForFloor: PortfolioForFloorBundle | null;
}

export interface MarketItem extends DatedValue {
  /** More than a year old (or undated). */
  stale: boolean;
}
export interface MarketMeta {
  /** Date the defaults file was last checked. */
  asOf: string;
  capeUS: MarketItem;
  capeEx: MarketItem;
  bondReturn: MarketItem;
  lastYearInflation: MarketItem & { year: number | null };
}

export interface Notice {
  level: 'info' | 'caution';
  text: string;
  /** Optional link shown after the text, e.g. the change log. */
  link?: { href: string; label: string };
}

const SIM_DEBOUNCE_MS = 120;
const LAZY_DEBOUNCE_MS = 250;
const AUTOSAVE_MS = 400;

function idle<T>(): Slot<T> {
  return { status: 'idle', data: null, error: null };
}

function marketMeta(now: Date): MarketMeta {
  const stale = new Set(staleMarketValues({ year: now.getFullYear(), month: now.getMonth() + 1 }).map((s) => s.key));
  const m = MARKET_DEFAULTS;
  return {
    asOf: m.asOf,
    capeUS: { ...m.capeUS, stale: stale.has('capeUS') },
    capeEx: { ...m.capeEx, stale: stale.has('capeEx') },
    bondReturn: { ...m.bondRealReturn, stale: stale.has('bondRealReturn') },
    lastYearInflation: { ...m.lastYearInflation, stale: stale.has('lastYearInflation') },
  };
}

const json = (x: unknown): string => JSON.stringify(x);

function debounce(fn: () => void, ms: number): { run: () => void; cancel: () => void } {
  let t: ReturnType<typeof setTimeout> | null = null;
  return {
    run() {
      if (t) clearTimeout(t);
      t = setTimeout(() => {
        t = null;
        fn();
      }, ms);
    },
    cancel() {
      if (t) clearTimeout(t);
      t = null;
    },
  };
}

class AppState {
  readonly year: number = new Date().getFullYear();
  readonly market: MarketMeta = marketMeta(new Date());
  readonly store: PlanStore;
  private _engine: EngineClient | null = null;

  plan = $state<Plan>(defaultPlan(new Date().getFullYear()));
  mode = $state<Mode>('explore');
  strategy = $state<RuleName>('combined');
  rate = $state(DEFAULT_RATE);
  active = $state<{ id: string | null; name: string; source: PlanSource }>({ id: null, name: 'Your plan', source: 'defaults' });
  earnings = $state<EarningsRecords>({});
  compareWithId = $state<string | null>(null);
  savedPlans = $state<PlanSummary[]>([]);
  storageNote = $state<string | null>(null);
  notices = $state<Notice[]>([]);
  loadWarnings = $state<PlanWarning[]>([]);

  sim = $state<Slot<SimBundle>>(idle());
  // Raw: thousands of numbers that are only ever replaced whole.
  paths = $state.raw<Slot<PathsBundle>>(idle());
  fixedCosts = $state.raw<Slot<FixedCostsBundle>>(idle());
  compare = $state.raw<Slot<CompareBundle>>(idle());
  replay = $state<Slot<PathResult | null>>(idle());
  solver = $state<Slot<SolverBundle>>(idle());

  /** JSON of the plan as last loaded or saved. */
  private baseline = $state<string>('');
  private everSaved = $state(false);

  private want = $state({
    compare: null as CompareRequestOptions | null,
    replay: null as number | null,
    safeFloor: false,
    portfolioForFloor: null as number | null,
  });

  private planJson = $derived(json(this.plan));
  dirty = $derived(this.planJson !== this.baseline);
  unsaved = $derived(this.dirty || (this.active.id === null && (this.active.source === 'link' || this.active.source === 'file')));
  floorSource: FloorSource = $derived(floorSource(this.plan, { january: this.mode === 'january' }));
  /** The worked-out floor of the last run that had one; kept while a newer one is worked out. */
  private workedOut = $state<number | null>(null);
  floorKnown = $derived(this.floorSource !== 'worked-out' || this.workedOut !== null);
  resolved: Plan = $derived.by(() => {
    if (this.floorSource === 'carried') return withFloor(this.plan, carriedFloor(this.plan));
    if (this.floorSource !== 'worked-out') return this.plan;
    // While a slider moves, the floor is a step behind the total and must not pass it.
    const total = planThisYear(withFloor(this.plan, 0), { january: this.mode === 'january' }).result.total;
    return withFloor(this.plan, Math.min(this.workedOut ?? 0, Math.max(total, 0)));
  });
  thisYear: PlanThisYear = $derived(planThisYear(this.resolved, { january: this.mode === 'january' }));
  combined = $derived(this.strategy === 'combined');
  firstYear: { spend: number; withdrawal: number } = $derived.by(() => {
    if (this.combined) return this.thisYear.result;
    const { inputs } = planToEngine(this.plan, { january: false, rule: this.strategy, rate: this.rate });
    const row = simulateFixed(inputs).rows[0];
    return { spend: row?.spendActual ?? 0, withdrawal: row?.withdrawal ?? 0 };
  });
  floor = $derived(effectiveFloor(this.resolved));
  calculatedReturn = $derived(
    estimateReturn({
      wUS: this.plan.usShare,
      capeUS: this.plan.capeUS,
      capeEx: this.plan.capeEx,
      stockShare: this.plan.stockShare,
      rBond: this.plan.bondReturn,
      fee: this.plan.fee,
      returnOverride: null,
    }).rGross,
  );

  private started = false;
  private pathsBusy = false;
  private pathsStale = false;

  constructor() {
    this.store = createPlanStore({ currentYear: this.year });
    this.baseline = json(this.plan);
  }

  get engine(): EngineClient {
    this._engine ??= createEngineClient();
    return this._engine;
  }

  // -------------------------------------------------------------------------------------------
  // Start-up
  // -------------------------------------------------------------------------------------------

  start(): void {
    if (this.started) return;
    this.started = true;
    const hash = typeof location !== 'undefined' ? location.hash : '';
    const link = decodeFragment(hash, this.year);
    /** "#strategy=fixed": a link from another page of this site that only picks the strategy. */
    const asked = cleanStrategy(fragmentValue(hash, 'strategy'));
    // Later edits must not look like the link, so the fragment goes (decision D22).
    if (link || asked) {
      try {
        history.replaceState(history.state, '', location.pathname + location.search);
      } catch {
        // ignore
      }
    }
    if (link) this.setPlanFromLink(link);
    else {
      const w = this.store.loadWorking();
      if (w) {
        const saved = w.savedId ? this.store.get(w.savedId) : null;
        // A plan whose saved record was deleted (here or in another tab) stays unsaved after a reload.
        const orphan = !saved && (w.source === 'working' || w.source === 'saved' || w.savedId !== null);
        this.plan = w.plan;
        this.mode = w.mode;
        this.rate = w.rate ?? DEFAULT_RATE;
        this.setStrategy(w.strategy ?? 'combined');
        this.earnings = w.earnings ?? saved?.earnings ?? {};
        this.active = { id: saved ? saved.id : null, name: saved ? saved.name : w.name, source: saved ? 'saved' : orphan ? 'working' : w.source };
        // Unsaved edits to a saved plan stay marked as unsaved after a reload.
        this.baseline = saved ? json(saved.plan) : orphan ? '' : json(w.plan);
        this.everSaved = !!saved;
        // Made under an older rule: say once what changed. The autosave rewrites the working copy
        // under this version, and the saved record is marked, so it is not said again.
        const older = ruleChangeNotice(w.ruleVersion);
        if (older) this.noteRuleChange(older);
        if (saved && ruleChangeNotice(saved.ruleVersion)) this.store.markRuleVersion(saved.id);
      }
    }
    if (asked) this.setStrategy(asked);
    this.refreshSaved();
    for (const p of this.store.problems) this.notices.push({ level: 'caution', text: p });
    this.storageNote = this.store.note;
    this.startEffects();
  }

  private startEffects(): void {
    $effect.root(() => {
      const autosave = debounce(() => this.writeWorking(), AUTOSAVE_MS);
      $effect(() => {
        void this.planJson;
        void this.mode;
        void this.strategy;
        void this.rate;
        void this.active.id;
        void this.active.name;
        void json(this.earnings);
        autosave.run();
      });

      const sim = debounce(() => this.runSim(), SIM_DEBOUNCE_MS);
      $effect(() => {
        void this.planJson;
        void this.mode;
        void this.strategy;
        void this.rate;
        untrack(() => {
          if (this.sim.status !== 'running') this.sim = { ...this.sim, status: 'running' };
        });
        sim.run();
      });

      $effect(() => {
        void this.planJson;
        void this.mode;
        void this.strategy;
        void this.rate;
        untrack(() => void this.runPaths());
      });

      const lazy = debounce(() => this.runLazy(), LAZY_DEBOUNCE_MS);
      $effect(() => {
        void this.planJson;
        void this.mode;
        void this.strategy;
        void this.rate;
        void json(this.want);
        lazy.run();
      });

      if (typeof window !== 'undefined') {
        // A last write when the tab is hidden or closed, so a reload loses nothing.
        const flush = () => {
          autosave.cancel();
          this.writeWorking();
        };
        window.addEventListener('pagehide', flush);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'hidden') flush();
        });
      }
    });
  }

  private writeWorking(): void {
    this.store.saveWorking({
      plan: $state.snapshot(this.plan) as Plan,
      savedId: this.active.id,
      name: this.active.name,
      source: this.active.source,
      mode: this.mode,
      strategy: this.strategy,
      rate: this.rate,
      earnings: this.active.id === null ? ($state.snapshot(this.earnings) as EarningsRecords) : undefined,
    });
    if (this.store.note !== this.storageNote) this.storageNote = this.store.note;
  }

  // -------------------------------------------------------------------------------------------
  // Recalculation
  // -------------------------------------------------------------------------------------------

  private args() {
    return { plan: $state.snapshot(this.plan) as Plan, january: this.mode === 'january' };
  }

  /** args() for the requests that follow the strategy shown; the comparison and the solvers do not. */
  private strategyArgs() {
    return { ...this.args(), rule: this.strategy, rate: this.rate };
  }

  private async fill<T>(get: () => Slot<T>, set: (s: Slot<T>) => void, work: Promise<T | null>): Promise<void> {
    const cur = get();
    if (cur.status !== 'running') set({ ...cur, status: 'running' });
    try {
      const data = await work;
      if (data === null && get().status === 'running') {
        // Superseded: the newer request will fill the slot.
        return;
      }
      set({ status: 'ready', data, error: null });
    } catch (err) {
      set({ status: 'error', data: get().data, error: err instanceof Error ? err.message : String(err) });
    }
  }

  private runSim(): void {
    void this.fill(
      () => this.sim,
      (s) => (this.sim = s),
      this.engine.request('simulate', this.strategyArgs()),
    );
  }

  private async runPaths(): Promise<void> {
    this.pathsStale = true;
    if (this.pathsBusy) return;
    this.pathsBusy = true;
    while (this.pathsStale) {
      this.pathsStale = false;
      await this.fill(
        () => this.paths,
        (s) => (this.paths = s),
        this.engine.request('paths', this.strategyArgs()),
      );
      if (this.paths.data?.workedOut) this.workedOut = this.paths.data.floor;
    }
    this.pathsBusy = false;
  }

  private runLazy(): void {
    const w = $state.snapshot(this.want);
    const a = this.args();
    if (this.combined && this.floorSource === 'worked-out') {
      void this.fill(
        () => this.fixedCosts,
        (s) => (this.fixedCosts = s),
        this.engine.request('fixedCosts', a),
      );
    }
    if (w.compare) {
      void this.fill(
        () => this.compare,
        (s) => (this.compare = s),
        this.engine.request('compare', { ...a, options: w.compare }),
      );
    }
    if (w.replay !== null) {
      const year = w.replay;
      const cur = this.replay;
      if (cur.status !== 'running') this.replay = { ...cur, status: 'running' };
      this.engine
        .request('replay', { ...this.strategyArgs(), startYear: year })
        .then((data) => {
          // `null` here is either "superseded" or "no such start year"; only the latest request lands.
          if (this.want.replay !== year) return;
          this.replay = { status: 'ready', data, error: null };
        })
        .catch((err) => {
          this.replay = { status: 'error', data: this.replay.data, error: err instanceof Error ? err.message : String(err) };
        });
    }
    if (w.safeFloor || w.portfolioForFloor !== null) {
      const cur = this.solver;
      if (cur.status !== 'running') this.solver = { ...cur, status: 'running' };
      const jobs: Promise<void>[] = [];
      const next: SolverBundle = { safeFloor: cur.data?.safeFloor ?? null, portfolioForFloor: cur.data?.portfolioForFloor ?? null };
      let superseded = false;
      if (w.safeFloor) {
        jobs.push(
          this.engine.request('safeFloor', a).then((r) => {
            if (r === null) superseded = true;
            else next.safeFloor = r;
          }),
        );
      }
      if (w.portfolioForFloor !== null) {
        jobs.push(
          this.engine.request('portfolioForFloor', { ...a, floor: w.portfolioForFloor }).then((r) => {
            if (r === null) superseded = true;
            else next.portfolioForFloor = r;
          }),
        );
      }
      Promise.all(jobs)
        .then(() => {
          if (!superseded) this.solver = { status: 'ready', data: next, error: null };
        })
        .catch((err) => {
          this.solver = { status: 'error', data: this.solver.data, error: err instanceof Error ? err.message : String(err) };
        });
    }
  }

  /** Start (or update) the comparison of rules; it then follows plan edits. */
  ensureCompare(options: CompareRequestOptions = {}): void {
    const next = { rate: options.rate ?? 0.04, ...(options.rules ? { rules: [...options.rules] } : {}) };
    if (json(next) !== json(this.want.compare)) this.want.compare = next;
  }
  releaseCompare(): void {
    this.want.compare = null;
  }

  /** Replay one start year; it then follows plan edits. */
  ensureReplay(startYear: number): void {
    if (this.want.replay !== startYear) this.want.replay = startYear;
  }
  releaseReplay(): void {
    this.want.replay = null;
  }

  /** Work out the highest floor that never failed; it then follows plan edits. */
  ensureSolver(): void {
    if (!this.want.safeFloor) this.want.safeFloor = true;
  }
  /** Work out the portfolio needed for this floor; it then follows plan edits. */
  ensurePortfolioForFloor(floor: number): void {
    if (Number.isFinite(floor) && floor >= 0 && this.want.portfolioForFloor !== floor) this.want.portfolioForFloor = floor;
  }
  releaseSolver(): void {
    this.want.safeFloor = false;
    this.want.portfolioForFloor = null;
  }

  // -------------------------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------------------------

  setMode(mode: Mode): void {
    this.mode = mode === 'january' ? 'january' : 'explore';
    // The check-in carries a base and last year's plan forward, which only base and bonus has.
    if (this.mode === 'january') this.strategy = 'combined';
  }

  setStrategy(rule: RuleName): void {
    this.strategy = rule;
    if (rule !== 'combined') this.mode = 'explore';
  }

  setRate(rate: number): void {
    this.rate = cleanRate(rate) ?? this.rate;
  }

  /** Swap in a plan. It is sanitised first. */
  replacePlan(plan: unknown, opts: { name?: string; source?: PlanSource; id?: string | null; markClean?: boolean } = {}): PlanWarning[] {
    const { plan: clean, warnings } = sanitizePlan(plan, this.year);
    this.plan = clean;
    this.active = {
      id: opts.id !== undefined ? opts.id : this.active.id,
      name: opts.name ?? this.active.name,
      source: opts.source ?? this.active.source,
    };
    if (opts.markClean) this.baseline = json(clean);
    this.loadWarnings = warnings;
    return warnings;
  }

  resetToDefaults(): void {
    this.replacePlan(defaultPlan(this.year), { name: 'Your plan', source: 'defaults', id: null, markClean: true });
    this.earnings = {};
    this.everSaved = false;
    this.loadWarnings = [];
  }

  loadPlan(record: SavedPlan): void {
    this.replacePlan(record.plan, { name: record.name, source: 'saved', id: record.id, markClean: true });
    this.earnings = { ...(record.earnings ?? {}) };
    this.everSaved = true;
    this.store.setLastOpen(record.id);
    const older = ruleChangeNotice(record.ruleVersion);
    if (older) {
      this.noteRuleChange(older);
      this.store.markRuleVersion(record.id);
      this.refreshSaved();
    }
  }

  /** The one-time "the rule changed" notice, with a link to the change log. */
  private noteRuleChange(text: string): void {
    if (this.notices.some((n) => n.text === text)) return;
    this.notices.push({ level: 'caution', text, link: { href: CHANGELOG_URL, label: 'What changed (change log)' } });
  }

  setPlanFromLink(link: DecodedLink): void {
    this.replacePlan(link.plan, { name: link.name ?? 'Shared plan', source: 'link', id: null, markClean: true });
    this.loadWarnings = link.warnings;
    this.earnings = {};
    this.everSaved = false;
    if (link.rate !== null) this.rate = link.rate;
    this.setStrategy(link.strategy);
    this.notices.push({
      level: 'info',
      text: 'You opened a shared plan. It is not saved on this device until you save it.',
    });
    const older = ruleChangeNotice(link.ruleVersion, 'link');
    if (older) this.noteRuleChange(older);
    const repaired = link.warnings.filter((w) => w.level === 'repaired').length;
    if (repaired > 0) {
      this.notices.push({ level: 'caution', text: `${repaired} ${repaired === 1 ? 'value' : 'values'} in the link could not be used as given and ${repaired === 1 ? 'was' : 'were'} repaired.` });
    }
    for (const w of link.warnings) if (w.level === 'note') this.notices.push({ level: 'info', text: w.message });
  }

  saveCurrent(name?: string): SavedPlan {
    const rec = this.store.save({
      id: this.active.id,
      name: name ?? this.active.name,
      plan: $state.snapshot(this.plan) as Plan,
      earnings: $state.snapshot(this.earnings) as EarningsRecords,
    });
    this.afterSave(rec);
    return rec;
  }

  saveAsNew(name: string): SavedPlan {
    const rec = this.store.save({
      id: null,
      name,
      plan: $state.snapshot(this.plan) as Plan,
      earnings: $state.snapshot(this.earnings) as EarningsRecords,
    });
    this.afterSave(rec);
    return rec;
  }

  private afterSave(rec: SavedPlan): void {
    this.active = { id: rec.id, name: rec.name, source: 'saved' };
    this.baseline = json(rec.plan);
    // The stored plan is sanitised; keep the page's copy identical so `dirty` reads false.
    if (json(rec.plan) !== this.planJson) this.plan = rec.plan;
    this.everSaved = true;
    this.store.setLastOpen(rec.id);
    this.refreshSaved();
  }

  refreshSaved(): void {
    this.savedPlans = this.store.list();
    if (this.store.note !== this.storageNote) this.storageNote = this.store.note;
  }

  setEarnings(person: 'person1' | 'person2', text: string | null): void {
    const next = { ...this.earnings };
    if (text && text.trim() !== '') next[person] = text;
    else delete next[person];
    this.earnings = next;
    if (this.active.id) {
      const rec = this.store.get(this.active.id);
      if (rec) this.store.save({ id: rec.id, name: rec.name, plan: rec.plan, earnings: next });
    }
  }

  setFloor(amount: number): void {
    this.plan.floor = amount;
    this.plan.floorFollowsPortfolio = false;
  }

  floorBackToDefault(): void {
    this.plan.floorFollowsPortfolio = true;
    this.plan.floor = Math.round(this.plan.floorShare * this.plan.portfolio);
  }

  setActiveName(name: string): void {
    const n = name.replace(/\s+/g, ' ').trim();
    if (n) this.active = { ...this.active, name: n };
  }

  detachActive(): void {
    this.active = { id: null, name: this.active.name, source: 'working' };
    this.everSaved = false;
    // Nothing saved matches it any more, so it reads as unsaved until saved again.
    this.baseline = '';
    this.store.setLastOpen(null);
  }

  attachTo(record: SavedPlan): void {
    this.active = { id: record.id, name: record.name, source: 'saved' };
    this.baseline = json(record.plan);
    this.everSaved = true;
    this.store.setLastOpen(record.id);
    this.refreshSaved();
  }

  prefill(apply: (plan: Plan) => void): void {
    apply(this.plan);
    if (this.baseline) {
      try {
        const b = JSON.parse(this.baseline) as Plan;
        apply(b);
        this.baseline = json(b);
      } catch {
        // leave the baseline as it was
      }
    }
  }

  dismissNotice(i: number): void {
    this.notices.splice(i, 1);
  }
}

/** The page's state. One instance per page. */
export const app = new AppState();
