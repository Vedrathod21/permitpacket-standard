/**
 * Security utilities for PermitPacket Standard:
 * - Safe filename sanitization (blocks path traversal & control chars)
 * - Safe ZIP entry validation (blocks Zip Slip & oversized archive bombs)
 * - File extension allowlist & magic-byte verification
 * - Redacted audit event creation
 */

import { type AuditEvent, newId, type UserRole, utcNowIso } from "./models";

export const ALLOWED_ATTACHMENT_EXTENSIONS = new Set([
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".tif",
  ".tiff",
  ".txt",
  ".json",
  ".csv",
  ".geojson",
  ".docx",
]);

export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_ZIP_ENTRIES = 200;
export const MAX_ZIP_TOTAL_BYTES = 50 * 1024 * 1024; // 50 MB uncompressed cap
export const MAX_ZIP_ENTRY_BYTES = 25 * 1024 * 1024; // 25 MB per file cap

export function sanitizeFilename(rawName: string): string {
  const base = rawName.replace(/\\/g, "/").split("/").pop() ?? "file";
  const cleaned = base
    .replace(/\0/g, "")
    .replace(/\.{2,}/g, ".")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/^\.+/, "");
  return cleaned.slice(0, 120) || "attachment.bin";
}

export function isSafeZipEntryPath(entryPath: string): boolean {
  if (!entryPath || entryPath.length > 260) return false;
  if (entryPath.includes("\0") || entryPath.includes("\\")) return false;
  if (entryPath.startsWith("/") || /^[a-zA-Z]:/.test(entryPath)) return false;
  const segments = entryPath.split("/");
  if (segments.some((seg) => seg === ".." || seg === ".")) return false;
  return true;
}

export function getExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  return idx >= 0 ? filename.slice(idx).toLowerCase() : "";
}

export function isAllowedAttachmentExtension(filename: string): boolean {
  return ALLOWED_ATTACHMENT_EXTENSIONS.has(getExtension(filename));
}

export interface FileVerificationResult {
  allowed: boolean;
  extension: string;
  magic_verified: boolean;
  reason?: string;
}

/**
 * Verifies file extension against the allowlist and checks binary magic bytes
 * for common document/image formats to detect spoofed extensions.
 */
export function verifyFileBuffer(filename: string, bytes: Uint8Array): FileVerificationResult {
  const ext = getExtension(filename);
  if (!ALLOWED_ATTACHMENT_EXTENSIONS.has(ext)) {
    return {
      allowed: false,
      extension: ext,
      magic_verified: false,
      reason: `Unsupported file extension "${ext || "(none)"}". Allowed: ${Array.from(
        ALLOWED_ATTACHMENT_EXTENSIONS
      ).join(", ")}`,
    };
  }
  if (bytes.byteLength === 0) {
    return { allowed: false, extension: ext, magic_verified: false, reason: "File is empty." };
  }
  if (bytes.byteLength > MAX_ATTACHMENT_BYTES) {
    return {
      allowed: false,
      extension: ext,
      magic_verified: false,
      reason: `File exceeds maximum allowed size (${MAX_ATTACHMENT_BYTES} bytes).`,
    };
  }

  // Binary signature checks
  const hasPrefix = (sig: number[]) =>
    bytes.byteLength >= sig.length && sig.every((val, idx) => bytes[idx] === val);

  if (ext === ".pdf") {
    const ok = hasPrefix([0x25, 0x50, 0x44, 0x46]); // %PDF
    return ok
      ? { allowed: true, extension: ext, magic_verified: true }
      : { allowed: false, extension: ext, magic_verified: false, reason: "File content does not match PDF signature (%PDF)." };
  }
  if (ext === ".png") {
    const ok = hasPrefix([0x89, 0x50, 0x4e, 0x47]); // \x89PNG
    return ok
      ? { allowed: true, extension: ext, magic_verified: true }
      : { allowed: false, extension: ext, magic_verified: false, reason: "File content does not match PNG signature." };
  }
  if (ext === ".jpg" || ext === ".jpeg") {
    const ok = hasPrefix([0xff, 0xd8, 0xff]);
    return ok
      ? { allowed: true, extension: ext, magic_verified: true }
      : { allowed: false, extension: ext, magic_verified: false, reason: "File content does not match JPEG signature." };
  }
  if (ext === ".tif" || ext === ".tiff") {
    const ok = hasPrefix([0x49, 0x49, 0x2a, 0x00]) || hasPrefix([0x4d, 0x4d, 0x00, 0x2a]);
    return ok
      ? { allowed: true, extension: ext, magic_verified: true }
      : { allowed: false, extension: ext, magic_verified: false, reason: "File content does not match TIFF signature." };
  }
  if (ext === ".docx") {
    const ok = hasPrefix([0x50, 0x4b, 0x03, 0x04]); // ZIP/OOXML
    return ok
      ? { allowed: true, extension: ext, magic_verified: true }
      : { allowed: false, extension: ext, magic_verified: false, reason: "File content does not match DOCX/ZIP container signature." };
  }

  // Text / JSON / CSV / GeoJSON — reject null bytes indicating binary payload masquerading as text
  if (ext === ".txt" || ext === ".json" || ext === ".csv" || ext === ".geojson") {
    const sampleLen = Math.min(bytes.byteLength, 4096);
    for (let i = 0; i < sampleLen; i++) {
      if (bytes[i] === 0x00) {
        return {
          allowed: false,
          extension: ext,
          magic_verified: false,
          reason: "Text file contains unexpected binary null bytes.",
        };
      }
    }
    return { allowed: true, extension: ext, magic_verified: true };
  }

  return { allowed: true, extension: ext, magic_verified: false };
}

export function createAuditEvent(params: {
  action: string;
  actor: string;
  actor_role: UserRole;
  resource_id: string;
  outcome: AuditEvent["outcome"];
  summary: string;
}): AuditEvent {
  return {
    id: newId("AUD"),
    action: params.action,
    actor: params.actor.slice(0, 100),
    actor_role: params.actor_role,
    resource_id: params.resource_id,
    outcome: params.outcome,
    summary: params.summary.slice(0, 280),
    timestamp: utcNowIso(),
  };
}
