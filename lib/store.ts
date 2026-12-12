// Tiny key-value store. Local: a JSON file. Deployed: a Supabase table `kv(key text primary key, value jsonb)`.
import fs from "node:fs";
import path from "node:path";

export interface Store {
  kind: string;
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  /** True the first time an id is seen (webhook dedupe). */
  claim(id: string): Promise<boolean>;
}

class FileStore implements Store {
  kind = "file";
  // Vercel only lets functions write to /tmp (per instance, wiped on cold start): fine for a first look, use Supabase for real.
  private file = process.env.VERCEL ? "/tmp/life-rpg-store.json" : path.join(process.cwd(), ".data", "store.json");
  private mem: Record<string, unknown> | null = null;
  private load(): Record<string, unknown> {
    if (this.mem) return this.mem;
    try { this.mem = JSON.parse(fs.readFileSync(this.file, "utf8")); } catch { this.mem = {}; }
    return this.mem!;
  }
  private save() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.mem, null, 1));
    } catch { /* read-only disk: stay in memory */ }
  }
  async get<T>(key: string) { return (this.load()[key] as T) ?? null; }
  async set(key: string, value: unknown) { this.load()[key] = value; this.save(); }
  async claim(id: string) {
    const db = this.load();
    const seen = (db["_events"] as string[]) ?? [];
    if (seen.includes(id)) return false;
    db["_events"] = [...seen.slice(-499), id];
    this.save();
    return true;
  }
}

class SupabaseStore implements Store {
  kind = "supabase";
  constructor(private url: string, private key: string) {}
  private h(extra: Record<string, string> = {}) {
    // New "sb_secret_" keys go in apikey only; legacy service_role JWTs also go in Authorization.
    const auth: Record<string, string> = this.key.startsWith("eyJ") ? { Authorization: `Bearer ${this.key}` } : {};
    return { apikey: this.key, ...auth, "Content-Type": "application/json", ...extra };
  }
  async get<T>(key: string) {
    const r = await fetch(`${this.url}/rest/v1/kv?key=eq.${encodeURIComponent(key)}&select=value`, { headers: this.h(), cache: "no-store" });
    if (!r.ok) throw new Error(`store get ${r.status}`);
    const rows = (await r.json()) as { value: T }[];
    return rows[0]?.value ?? null;
  }
  async set(key: string, value: unknown) {
    const r = await fetch(`${this.url}/rest/v1/kv`, {
      method: "POST",
      headers: this.h({ Prefer: "resolution=merge-duplicates,return=minimal" }),
      body: JSON.stringify({ key, value }),
    });
    if (!r.ok) throw new Error(`store set ${r.status}`);
  }
  async claim(id: string) {
    const r = await fetch(`${this.url}/rest/v1/kv`, {
      method: "POST",
      headers: this.h({ Prefer: "return=minimal" }),
      body: JSON.stringify({ key: `evt:${id}`, value: true }),
    });
    if (r.status === 409) return false;
    if (!r.ok) throw new Error(`store claim ${r.status}`);
    return true;
  }
}

let store: Store | null = null;
export function getStore(): Store {
  if (store) return store;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  store = url && key ? new SupabaseStore(url.replace(/\/$/, ""), key) : new FileStore();
  return store;
}

// ---------- turns mirror ----------

export type Turn = { at: string; player: string; in: string; out: string[]; ms: number; intent: string };

export async function addTurn(t: Turn, list = "turns"): Promise<void> {
  const s = getStore();
  const all = (await s.get<Turn[]>(list)) ?? [];
  await s.set(list, [...all.slice(-49), t]);
}

export async function recentTurns(n = 5, list = "turns"): Promise<Turn[]> {
  const all = (await getStore().get<Turn[]>(list)) ?? [];
  return all.slice(-n).reverse();
}
