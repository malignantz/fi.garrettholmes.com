// The calculation worker. Started by client.ts with
// new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' }).
import returns from '../../data/returns.json';
import type { ReturnsData } from '../../engine/types';
import { createHandler } from './handler';
import type { WorkerRequest, WorkerResponse } from './protocol';

const handle = createHandler(returns as unknown as ReturnsData);

const scope = self as unknown as {
  postMessage(message: WorkerResponse): void;
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
};

scope.onmessage = (event) => {
  const { id, kind, args } = event.data;
  try {
    scope.postMessage({ id, ok: true, kind, data: handle(kind, args) } as WorkerResponse);
  } catch (err) {
    scope.postMessage({ id, ok: false, kind, error: err instanceof Error ? err.message : String(err) });
  }
};
