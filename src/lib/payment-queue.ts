import { createHash } from "node:crypto";

export interface IncomingPaymentEvent {
  id: string;
  amount: number;
  bank: string;
  reference: string | null;
  sender: string | null;
  rawText: string | null;
  receivedAt: string;
}

const MAX_EVENTS_PER_CHANNEL = 50;
const EVENT_TTL_MS = 10 * 60 * 1000; // 10 minutes

const globalStore = globalThis as unknown as {
  __somnamkamPaymentQueues?: Map<string, IncomingPaymentEvent[]>;
};

function getMemoryStore(): Map<string, IncomingPaymentEvent[]> {
  if (!globalStore.__somnamkamPaymentQueues) {
    globalStore.__somnamkamPaymentQueues = new Map();
  }
  return globalStore.__somnamkamPaymentQueues;
}

function getKvConfig(): { url: string; token: string } | null {
  const url =
    process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
  const token =
    process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
  if (url && token) {
    return { url: url.replace(/\/$/, ""), token };
  }
  return null;
}

export function hashChannelToken(token: string): string {
  return createHash("sha256").update(token.trim()).digest("hex").slice(0, 24);
}

export function getPaymentStorageMode(): "kv" | "memory" {
  return getKvConfig() ? "kv" : "memory";
}

function pruneEvents(events: IncomingPaymentEvent[]): IncomingPaymentEvent[] {
  const cutoff = Date.now() - EVENT_TTL_MS;
  return events
    .filter((e) => {
      const ts = new Date(e.receivedAt).getTime();
      return !Number.isNaN(ts) && ts >= cutoff;
    })
    .slice(-MAX_EVENTS_PER_CHANNEL);
}

export async function pushPaymentEvent(
  channelHash: string,
  event: IncomingPaymentEvent,
): Promise<void> {
  // Always keep warm in-memory copy
  const mem = getMemoryStore();
  const current = pruneEvents(mem.get(channelHash) ?? []);
  current.push(event);
  mem.set(channelHash, current.slice(-MAX_EVENTS_PER_CHANNEL));

  // Persist to Vercel KV / Upstash Redis REST if configured
  const kv = getKvConfig();
  if (!kv) return;

  const key = `somnamkam:pay:${channelHash}`;
  try {
    await fetch(`${kv.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${kv.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["RPUSH", key, JSON.stringify(event)],
        ["LTRIM", key, -MAX_EVENTS_PER_CHANNEL, -1],
        ["EXPIRE", key, Math.ceil(EVENT_TTL_MS / 1000)],
      ]),
      cache: "no-store",
    });
  } catch {
    // Fallback gracefully to in-memory store
  }
}

export async function listPaymentEventsSince(
  channelHash: string,
  sinceIso?: string | null,
): Promise<IncomingPaymentEvent[]> {
  const sinceTs = sinceIso ? new Date(sinceIso).getTime() : 0;
  const safeSince = Number.isNaN(sinceTs) ? 0 : sinceTs;

  const kv = getKvConfig();
  if (kv) {
    const key = `somnamkam:pay:${channelHash}`;
    try {
      const res = await fetch(`${kv.url}/lrange/${encodeURIComponent(key)}/0/-1`, {
        headers: { Authorization: `Bearer ${kv.token}` },
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as { result?: string[] };
        if (Array.isArray(json.result)) {
          const parsed = json.result
            .map((raw) => {
              try {
                return JSON.parse(raw) as IncomingPaymentEvent;
              } catch {
                return null;
              }
            })
            .filter((e): e is IncomingPaymentEvent => e !== null);

          return pruneEvents(parsed).filter(
            (e) => new Date(e.receivedAt).getTime() > safeSince,
          );
        }
      }
    } catch {
      // Fallback to in-memory queue
    }
  }

  const mem = getMemoryStore();
  const pruned = pruneEvents(mem.get(channelHash) ?? []);
  mem.set(channelHash, pruned);
  return pruned.filter((e) => new Date(e.receivedAt).getTime() > safeSince);
}
