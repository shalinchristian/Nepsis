import * as SQLite from 'expo-sqlite';
import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import {
  createContentDatabase,
  readContentVersion,
  type SqlExecutor,
} from './contentRepository';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const DB_ASSET = require('../../assets/db/nepsis.db');
const DB_NAME = 'nepsis.db';
const PROBE_NAME = 'nepsis-bundled-probe.db';
const VERSION_FILE = 'nepsis.db.version';

let dbPromise: Promise<ReturnType<typeof createContentDatabase>> | null = null;

async function copyAssetTo(targetPath: string): Promise<void> {
  const asset = Asset.fromModule(DB_ASSET);
  await asset.downloadAsync();
  if (!asset.localUri) {
    throw new Error('Failed to resolve bundled nepsis.db asset');
  }
  // Copy to a temporary name first so an interrupted copy never leaves a half-written DB.
  const tempPath = `${targetPath}.tmp`;
  await FileSystem.deleteAsync(tempPath, { idempotent: true });
  await FileSystem.copyAsync({ from: asset.localUri, to: tempPath });
  await FileSystem.deleteAsync(targetPath, { idempotent: true });
  await FileSystem.moveAsync({ from: tempPath, to: targetPath });
}

function executorFor(conn: SQLite.SQLiteDatabase): SqlExecutor {
  return {
    all: (sql, params = []) => conn.getAllAsync(sql, params),
    first: (sql, params = []) => conn.getFirstAsync(sql, params),
  };
}

/** Content version of the bundled asset, read from its meta table or the fallback constant. */
async function bundledContentVersion(sqliteDir: string): Promise<string> {
  const probePath = `${sqliteDir}/${PROBE_NAME}`;
  await copyAssetTo(probePath);
  const probe = await SQLite.openDatabaseAsync(PROBE_NAME, { useNewConnection: true });
  try {
    return await readContentVersion(executorFor(probe));
  } finally {
    await probe.closeAsync();
    await FileSystem.deleteAsync(probePath, { idempotent: true });
  }
}

async function openContent() {
  const sqliteDir = `${FileSystem.documentDirectory}SQLite`;
  const targetPath = `${sqliteDir}/${DB_NAME}`;
  const versionPath = `${sqliteDir}/${VERSION_FILE}`;

  const dirInfo = await FileSystem.getInfoAsync(sqliteDir);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(sqliteDir, { intermediates: true });
  }

  const bundledVersion = await bundledContentVersion(sqliteDir);
  const fileInfo = await FileSystem.getInfoAsync(targetPath);
  let installedVersion: string | null = null;
  if ((await FileSystem.getInfoAsync(versionPath)).exists) {
    installedVersion = (await FileSystem.readAsStringAsync(versionPath)).trim();
  }

  // Re-copy the bundled content whenever its version differs from the installed copy.
  // User data lives in AsyncStorage, so replacing the content DB never touches it.
  if (!fileInfo.exists || installedVersion !== bundledVersion) {
    await copyAssetTo(targetPath);
    await FileSystem.writeAsStringAsync(versionPath, bundledVersion);
  }

  const conn = await SQLite.openDatabaseAsync(DB_NAME, { useNewConnection: false });
  const repo = createContentDatabase(executorFor(conn));
  await repo.init();
  return repo;
}

function getRepo() {
  if (!dbPromise) {
    dbPromise = openContent().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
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

/** Native loads from a local file, so there is no download progress to report. */
export function subscribeDbLoadProgress(_fn: (p: number | null) => void): () => void {
  return () => {};
}
