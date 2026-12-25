/**
 * Local file-backed persistence for PERMITPACKET STANDARD (zero external DB).
 * Uses atomic temp-file rename for packets.json and strict path confinement
 * for uploaded attachment binaries under <DATA_DIR>/attachments/.
 */

import fs from "node:fs";
import path from "node:path";
import { migratePacket, type PermitPacket, sanitizeFilename } from "../src/permitpacket/index";
import { resolveDataRoot } from "./paths";

const DATA_ROOT = resolveDataRoot();
const PACKETS_FILE = path.join(DATA_ROOT, "packets.json");
const ATTACHMENTS_ROOT = path.join(DATA_ROOT, "attachments");

function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function resolveSafeAttachmentPath(packetId: string, storedPath: string): string {
  const safePacketDir = sanitizeFilename(packetId).replace(/[^A-Za-z0-9._-]/g, "_");
  const baseName = sanitizeFilename(path.basename(storedPath));
  if (!safePacketDir || !baseName) {
    throw new Error("Invalid attachment storage path.");
  }
  const resolved = path.resolve(ATTACHMENTS_ROOT, safePacketDir, baseName);
  const boundary = ATTACHMENTS_ROOT + path.sep;
  if (!resolved.startsWith(boundary)) {
    throw new Error("Attachment path escapes storage boundary.");
  }
  return resolved;
}

function resolveSafePacketDir(packetId: string): string {
  const safePacketDir = sanitizeFilename(packetId).replace(/[^A-Za-z0-9._-]/g, "_");
  if (!safePacketDir) {
    throw new Error("Invalid packet storage directory.");
  }
  const resolved = path.resolve(ATTACHMENTS_ROOT, safePacketDir);
  const boundary = ATTACHMENTS_ROOT + path.sep;
  if (!resolved.startsWith(boundary)) {
    throw new Error("Packet directory escapes storage boundary.");
  }
  return resolved;
}

export interface LoadedLocalStore {
  packets: Map<string, PermitPacket>;
  attachments: Map<string, Map<string, Uint8Array>>;
}

export function loadLocalStore(): LoadedLocalStore {
  const packets = new Map<string, PermitPacket>();
  const attachments = new Map<string, Map<string, Uint8Array>>();

  if (!fs.existsSync(PACKETS_FILE)) {
    return { packets, attachments };
  }

  try {
    const raw = fs.readFileSync(PACKETS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as unknown;
    const list = Array.isArray(parsed) ? parsed : [];

    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const migrated = migratePacket(item as PermitPacket);
      const id = migrated.manifest.packet_id;
      if (!id) continue;
      packets.set(id, migrated);

      const files = new Map<string, Uint8Array>();
      for (const att of migrated.attachments ?? []) {
        try {
          const fullPath = resolveSafeAttachmentPath(id, att.stored_path);
          if (fs.existsSync(fullPath)) {
            files.set(att.stored_path, new Uint8Array(fs.readFileSync(fullPath)));
          }
        } catch (err) {
          console.warn(
            `Skipped attachment "${att.stored_path}" for packet "${id}":`,
            err instanceof Error ? err.message : String(err)
          );
        }
      }
      attachments.set(id, files);
    }
  } catch (err) {
    console.warn(
      "Could not load persisted packets.json; starting cleanly:",
      err instanceof Error ? err.message : String(err)
    );
  }

  return { packets, attachments };
}

export function savePacketsToDisk(packetStore: Map<string, PermitPacket>): void {
  ensureDir(DATA_ROOT);
  const payload = JSON.stringify(Array.from(packetStore.values()), null, 2);
  const tmpFile = `${PACKETS_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, payload, "utf-8");
  fs.renameSync(tmpFile, PACKETS_FILE);
}

export function saveAttachmentToDisk(packetId: string, storedPath: string, bytes: Uint8Array): void {
  const target = resolveSafeAttachmentPath(packetId, storedPath);
  ensureDir(path.dirname(target));
  fs.writeFileSync(target, Buffer.from(bytes));
}

export function deletePacketAttachmentsFromDisk(packetId: string): void {
  const dir = resolveSafePacketDir(packetId);
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

export function getPersistenceMode(): string {
  return "local-file";
}
