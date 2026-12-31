// Promise wrapper around the calculation worker.
//
//   const engine = createEngineClient();
//   const bundle = await engine.request('simulate', { plan, january: false });
//
// Each request belongs to a "slot" (by default its kind). Only the latest request in a slot
// resolves with data; an earlier one still waiting resolves with `null` once superseded, so a
// slow answer never overwrites a newer one. If the worker cannot start, or dies, requests run on
// the main thread instead (the engine is fast enough for that; the page just pauses briefly).
import type { EngineKind, EngineRequests, EngineResponses, WorkerRequest, WorkerResponse } from './protocol';
import type { Handler } from './handler';

export interface EngineClient {
  request<K extends EngineKind>(kind: K, args: EngineRequests[K], slot?: string): Promise<EngineResponses[K] | null>;
  /** 'worker' while the worker is in use, 'main' after falling back. */
  readonly mode: 'worker' | 'main';
  terminate(): void;
}

interface Pending {
  slot: string;
  kind: EngineKind;
  args: unknown;
  resolve: (v: unknown) => void;
  reject: (e: Error) => void;
}

/** Copies Svelte state proxies (and anything else) into plain data that postMessage accepts. */
function plain<T>(x: T): T {
  return JSON.parse(JSON.stringify(x)) as T;
}

export function createEngineClient(opts: { worker?: () => Worker; forceMain?: boolean } = {}): EngineClient {
  let nextId = 1;
  const latest = new Map<string, number>();
  const pending = new Map<number, Pending>();
  let worker: Worker | null = null;
  let mode: 'worker' | 'main' = 'worker';
  let mainHandler: Promise<Handler> | null = null;

  function loadMain(): Promise<Handler> {
    // A separate chunk: the main bundle does not carry the engine's data unless it is needed.
    mainHandler ??= Promise.all([import('./handler'), import('../../data/returns.json')]).then(([h, d]) =>
      h.createHandler((d.default ?? d) as never),
    );
    return mainHandler;
  }

  function settle(id: number, fn: (p: Pending) => void): void {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    if (latest.get(p.slot) !== id) p.resolve(null);
    else fn(p);
  }

  function runMain(id: number, p: Pending): void {
    loadMain()
      .then((handle) => {
        // Yield first, so a burst of keystrokes collapses to the last request.
        setTimeout(() => {
          if (latest.get(p.slot) !== id) return settle(id, () => undefined);
          try {
            const data = handle(p.kind, p.args as never);
            settle(id, (q) => q.resolve(data));
          } catch (err) {
            settle(id, (q) => q.reject(err instanceof Error ? err : new Error(String(err))));
          }
        }, 0);
      })
      .catch((err) => settle(id, (q) => q.reject(err instanceof Error ? err : new Error(String(err)))));
  }

  function fallBack(): void {
    if (mode === 'main') return;
    mode = 'main';
    try {
      worker?.terminate();
    } catch {
      // ignore
    }
    worker = null;
    for (const [id, p] of pending) runMain(id, p);
  }

  if (opts.forceMain || typeof Worker === 'undefined') mode = 'main';
  else {
    try {
      worker = opts.worker ? opts.worker() : new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
        const msg = e.data;
        settle(msg.id, (p) => (msg.ok ? p.resolve(msg.data) : p.reject(new Error(msg.error))));
      };
      worker.onerror = (e) => {
        e.preventDefault?.();
        fallBack();
      };
      worker.onmessageerror = () => fallBack();
    } catch {
      mode = 'main';
      worker = null;
    }
  }

  return {
    get mode() {
      return mode;
    },
    request<K extends EngineKind>(kind: K, args: EngineRequests[K], slot: string = kind): Promise<EngineResponses[K] | null> {
      const id = nextId++;
      // Supersede the slot's earlier request at once, so its promise resolves now.
      const prev = latest.get(slot);
      latest.set(slot, id);
      if (prev !== undefined && pending.has(prev)) settle(prev, () => undefined);
      return new Promise<EngineResponses[K] | null>((resolve, reject) => {
        const data = plain(args);
        const p: Pending = { slot, kind, args: data, resolve: resolve as (v: unknown) => void, reject };
        pending.set(id, p);
        if (mode === 'main' || !worker) {
          runMain(id, p);
          return;
        }
        try {
          worker.postMessage({ id, kind, args: data } satisfies WorkerRequest<K>);
        } catch {
          fallBack();
        }
      });
    },
    terminate() {
      worker?.terminate();
      worker = null;
    },
  };
}
