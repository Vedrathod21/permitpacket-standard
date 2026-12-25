/**
 * SSRF-safe outbound Webhook Registry & HMAC-SHA256 Event Dispatcher.
 * Persists subscriptions atomically to <DATA_DIR>/webhooks.json.
 * Never logs or exposes signing secrets in public API responses.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { resolveDataRoot } from "./paths";

const DATA_ROOT = resolveDataRoot();
const WEBHOOKS_FILE = path.join(DATA_ROOT, "webhooks.json");

export type WebhookEventType =
  | "packet.created"
  | "packet.updated"
  | "packet.transitioned"
  | "attachment.uploaded"
  | "pki.verified";

const VALID_EVENTS = new Set<WebhookEventType>([
  "packet.created",
  "packet.updated",
  "packet.transitioned",
  "attachment.uploaded",
  "pki.verified",
]);

interface StoredWebhook {
  id: string;
  url: string;
  events: WebhookEventType[];
  secret: string;
  description: string;
  active: boolean;
  created_at: string;
}

export interface PublicWebhook {
  id: string;
  url: string;
  events: WebhookEventType[];
  description: string;
  active: boolean;
  created_at: string;
}

function ensureDir() {
  if (!fs.existsSync(DATA_ROOT)) fs.mkdirSync(DATA_ROOT, { recursive: true });
}

function loadWebhooks(): StoredWebhook[] {
  if (!fs.existsSync(WEBHOOKS_FILE)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(WEBHOOKS_FILE, "utf-8"));
    return Array.isArray(parsed) ? (parsed as StoredWebhook[]) : [];
  } catch {
    return [];
  }
}

function saveWebhooks(hooks: StoredWebhook[]): void {
  ensureDir();
  const tmp = `${WEBHOOKS_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(hooks, null, 2), "utf-8");
  fs.renameSync(tmp, WEBHOOKS_FILE);
}

export function isAllowedWebhookUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "Invalid webhook URL." };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, reason: "Webhook URL must use https: or http:." };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "metadata.google.internal" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return { ok: false, reason: "Loopback and internal hosts are not allowed for webhooks." };
  }
  const ipVer = net.isIP(host);
  if (ipVer === 4) {
    const o = host.split(".").map(Number);
    if (
      o[0] === 127 ||
      o[0] === 10 ||
      o[0] === 0 ||
      (o[0] === 169 && o[1] === 254) ||
      (o[0] === 192 && o[1] === 168) ||
      (o[0] === 172 && o[1] >= 16 && o[1] <= 31)
    ) {
      return { ok: false, reason: "Private or loopback IP addresses are not allowed for webhooks." };
    }
  }
  if (ipVer === 6 && (host === "::1" || host.startsWith("fe80:") || host.startsWith("fc") || host.startsWith("fd"))) {
    return { ok: false, reason: "Private or loopback IPv6 addresses are not allowed for webhooks." };
  }
  return { ok: true, url: parsed };
}

export function signWebhookPayload(secret: string, body: string): string {
  return `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`;
}

export function listWebhooks(): PublicWebhook[] {
  return loadWebhooks().map(({ id, url, events, description, active, created_at }) => ({
    id,
    url,
    events,
    description,
    active,
    created_at,
  }));
}

export function registerWebhook(params: {
  url: string;
  events: string[];
  secret?: string;
  description?: string;
}): { ok: true; webhook: PublicWebhook; signing_secret_generated?: string } | { ok: false; error: string } {
  const check = isAllowedWebhookUrl(params.url);
  if (!check.ok) return { ok: false, error: check.reason };

  const events = (params.events ?? []).filter((e): e is WebhookEventType => VALID_EVENTS.has(e as WebhookEventType));
  if (events.length === 0) {
    return { ok: false, error: "Provide at least one valid webhook event type." };
  }

  const generated = !params.secret?.trim();
  const secret = generated ? crypto.randomBytes(24).toString("hex") : params.secret!.trim();
  const hook: StoredWebhook = {
    id: `WHK-${crypto.randomBytes(5).toString("hex").toUpperCase()}`,
    url: check.url.toString(),
    events,
    secret,
    description: (params.description ?? "").trim().slice(0, 160),
    active: true,
    created_at: new Date().toISOString(),
  };

  const hooks = loadWebhooks();
  hooks.push(hook);
  saveWebhooks(hooks);

  return {
    ok: true,
    webhook: {
      id: hook.id,
      url: hook.url,
      events: hook.events,
      description: hook.description,
      active: hook.active,
      created_at: hook.created_at,
    },
    ...(generated ? { signing_secret_generated: secret } : {}),
  };
}

export function removeWebhook(id: string): boolean {
  const hooks = loadWebhooks();
  const next = hooks.filter((h) => h.id !== id);
  if (next.length === hooks.length) return false;
  saveWebhooks(next);
  return true;
}

export async function dispatchWebhookEvent(
  event: WebhookEventType,
  payload: Record<string, unknown>
): Promise<void> {
  const hooks = loadWebhooks().filter((h) => h.active && h.events.includes(event));
  if (hooks.length === 0) return;

  const body = JSON.stringify({ event, timestamp: new Date().toISOString(), data: payload });
  await Promise.allSettled(
    hooks.map(async (hook) => {
      const check = isAllowedWebhookUrl(hook.url);
      if (!check.ok) return;
      await fetch(check.url.toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-PermitPacket-Event": event,
          "X-PermitPacket-Signature": signWebhookPayload(hook.secret, body),
        },
        body,
        signal: AbortSignal.timeout(5_000),
      });
    })
  );
}
