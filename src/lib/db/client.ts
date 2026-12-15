import fs from "node:fs";
import path from "node:path";
import { DDL } from "./ddl";

export type Row = Record<string, any>;

interface Executor {
  kind: "pglite" | "postgres";
  query<T = Row>(text: string, params?: unknown[]): Promise<T[]>;
  exec(text: string): Promise<void>;
}

const g = globalThis as unknown as {
  __gp_db?: { executor?: Promise<Executor>; init?: Promise<void> };
};
if (!g.__gp_db) g.__gp_db = {};
const store = g.__gp_db;

async function makeExecutor(): Promise<Executor> {
  const url = process.env.DATABASE_URL;
  if (url && /^postgres(ql)?:\/\//.test(url)) {
    const { default: postgres } = await import("postgres");
    const wantSsl = process.env.DATABASE_SSL === "require" || /sslmode=require/.test(url);
    const sql = postgres(url, {
      max: Number(process.env.DATABASE_POOL_MAX ?? 4),
      prepare: false,
      onnotice: () => {},
      ...(wantSsl ? { ssl: "require" as const } : {}),
    });
    return {
      kind: "postgres",
      async query<T>(text: string, params: unknown[] = []) {
        const rows = await sql.unsafe(text, params as never[]);
        return rows as unknown as T[];
      },
      async exec(text: string) {
        await sql.unsafe(text);
      },
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = path.join(process.cwd(), ".data", "pglite");
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  const client = new PGlite(dir);
  await client.waitReady;
  return {
    kind: "pglite",
    async query<T>(text: string, params: unknown[] = []) {
      const res = await client.query<T>(text, params as never[]);
      return res.rows;
    },
    async exec(text: string) {
      await client.exec(text);
    },
  };
}

async function init(ex: Executor) {
  for (const stmt of DDL) {
    await ex.exec(stmt);
  }
}

export async function db(): Promise<Executor> {
  if (!store.executor) {
    store.executor = makeExecutor().catch((e) => {
      store.executor = undefined;
      throw e;
    });
  }
  const ex = await store.executor;
  if (!store.init) {
    store.init = init(ex).catch((e) => {
      store.init = undefined;
      throw e;
    });
  }
  await store.init;
  return ex;
}

export async function query<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  const ex = await db();
  return ex.query<T>(text, params);
}

export async function one<T = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export async function execute(text: string, params: unknown[] = []): Promise<void> {
  const ex = await db();
  await ex.query(text, params);
}

export async function scalar<T = number>(text: string, params: unknown[] = []): Promise<T | null> {
  const row = await one<{ v: T }>(text, params);
  return row?.v ?? null;
}

export async function meta(key: string): Promise<string | null> {
  const row = await one<{ value: string }>("SELECT value FROM pg_meta WHERE key = $1", [key]);
  return row?.value ?? null;
}

export async function setMeta(key: string, value: string): Promise<void> {
  await execute(
    "INSERT INTO pg_meta (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2",
    [key, value],
  );
}
