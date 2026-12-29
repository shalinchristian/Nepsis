import initSqlJs, { type Database } from 'sql.js';
import {
  createContentDatabase,
  type SqlExecutor,
} from './contentRepository';

let repoPromise: Promise<ReturnType<typeof createContentDatabase>> | null = null;

// Download progress (0..1), or null when the size is unknown. Used by the loading screen.
let loadProgress: number | null = null;
const progressListeners = new Set<(p: number | null) => void>();

function setLoadProgress(p: number | null) {
  loadProgress = p;
  progressListeners.forEach((fn) => fn(p));
}

export function subscribeDbLoadProgress(fn: (p: number | null) => void): () => void {
  progressListeners.add(fn);
  fn(loadProgress);
  return () => {
    progressListeners.delete(fn);
  };
}

async function readWithProgress(resp: Response): Promise<Uint8Array> {
  const total = Number(resp.headers.get('content-length') ?? 0);
  if (!resp.body || typeof resp.body.getReader !== 'function') {
    return new Uint8Array(await resp.arrayBuffer());
  }
  const reader = resp.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.byteLength;
      // content-length may be the compressed size; only report when it matches.
      if (total > 0 && received <= total) setLoadProgress(received / total);
    }
  }
  const out = new Uint8Array(received);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

function executorFor(conn: Database): SqlExecutor {
  const run = <T>(sql: string, params: (string | number)[] = []): T[] => {
    const stmt = conn.prepare(sql);
    try {
      if (params.length > 0) stmt.bind(params);
      const rows: T[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject() as unknown as T);
      return rows;
    } finally {
      stmt.free();
    }
  };
  return {
    async all<T>(sql: string, params?: (string | number)[]) {
      return run<T>(sql, params);
    },
    async first<T>(sql: string, params?: (string | number)[]) {
      return run<T>(sql, params)[0] ?? null;
    },
  };
}

async function openContent() {
  const SQL = await initSqlJs({ locateFile: () => '/sql-wasm.wasm' });
  const resp = await fetch('/nepsis.db');
  if (!resp.ok) {
    throw new Error(`Failed to load the Bible library (HTTP ${resp.status})`);
  }
  const bytes = await readWithProgress(resp);
  setLoadProgress(1);
  // Web always loads the bundled file fresh, so content updates need no version check.
  const repo = createContentDatabase(executorFor(new SQL.Database(bytes)));
  await repo.init();
  return repo;
}

function getRepo() {
  if (!repoPromise) {
    repoPromise = openContent().catch((err) => {
      repoPromise = null;
      throw err;
    });
  }
  return repoPromise;
}

export const db = new Proxy({} as Awaited<ReturnType<typeof openContent>>, {
  get(_target, prop) {
    return async (...args: unknown[]) => {
      const repo = await getRepo();
      const fn = (repo as unknown as Record<string, (...a: unknown[]) => unknown>)[prop as string];
      return fn.apply(repo, args);
    };
  },
});
