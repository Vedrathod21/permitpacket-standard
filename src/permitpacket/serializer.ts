/**
 * Serialize / deserialize PermitPacket to a portable .ppk.zip container
 * or pure JSON with Zip Slip and archive-bomb protections.
 */

import JSZip from "jszip";
import { migratePacket, type PermitPacket, toCeqCompatible } from "./models";
import { PacketValidator } from "./validator";
import {
  isSafeZipEntryPath,
  MAX_ZIP_ENTRIES,
  MAX_ZIP_ENTRY_BYTES,
  MAX_ZIP_TOTAL_BYTES,
  sanitizeFilename,
} from "./security";

export function buildReadme(packet: PermitPacket): string {
  return `PERMITPACKET STANDARD
Cloud Dynasty · Beyond Boundaries. Beyond Time.

Packet ID:     ${packet.manifest.packet_id}
Title:         ${packet.manifest.title}
Status:        ${packet.manifest.status}
Standard:      PermitPacket v${packet.manifest.standard_version}
Schema:        ${packet.manifest.schema_version ?? "1.1.0"} (${packet.manifest.schema_ref})

This container holds:
  - manifest.json   : full structured application data
  - ceq_view.json   : projection compatible with CEQ NEPA & Permitting Data Standard
  - attachments/    : original scanned documents and supporting files

The structured data enables machine-readable review while the attachments
preserve the paper-oriented evidence that agencies still require.

Built with Cloud Dynasty design principles.
`;
}

function stripInlinePayloads(packet: PermitPacket): PermitPacket {
  return {
    ...packet,
    attachments: (packet.attachments ?? []).map((att) => {
      const { content_base64: _omit, ...rest } = att;
      return rest;
    }),
  };
}

export function serializePacketJson(packet: PermitPacket, validate = true): string {
  if (validate) {
    new PacketValidator().assertValid(packet);
  }
  return JSON.stringify(stripInlinePayloads(packet), null, 2);
}

export async function serializePacketZip(
  packet: PermitPacket,
  attachmentContents: Record<string, Uint8Array | string> = {},
  validate = true
): Promise<Uint8Array> {
  if (validate) {
    new PacketValidator().assertValid(packet);
  }

  const zip = new JSZip();
  const cleanPacket = stripInlinePayloads(packet);
  zip.file("manifest.json", JSON.stringify(cleanPacket, null, 2));
  zip.file("ceq_view.json", JSON.stringify(toCeqCompatible(cleanPacket), null, 2));
  zip.file("README.txt", buildReadme(cleanPacket));

  for (const att of packet.attachments ?? []) {
    const safeStored = `attachments/${sanitizeFilename(att.stored_path.split("/").pop() || att.original_filename)}`;
    const provided = attachmentContents[att.stored_path] ?? attachmentContents[att.original_filename];
    if (provided !== undefined) {
      zip.file(safeStored, provided);
    } else if (att.content_base64) {
      zip.file(safeStored, att.content_base64, { base64: true });
    } else {
      zip.file(
        safeStored,
        `[Attachment placeholder for ${sanitizeFilename(att.original_filename)}]\n`
      );
    }
  }

  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

export function loadPacketFromJson(jsonText: string): PermitPacket {
  const data = JSON.parse(jsonText) as PermitPacket;
  if (!data || !data.manifest || !data.project) {
    throw new Error("Invalid PermitPacket JSON: missing manifest or project.");
  }
  return migratePacket(data);
}

export interface LoadedZipResult {
  packet: PermitPacket;
  ceqView: Record<string, unknown> | null;
  readme: string | null;
  files: string[];
  attachmentPreviews: Record<string, string>;
}

export async function loadPacketFromZip(bytes: Uint8Array): Promise<LoadedZipResult> {
  const zip = await JSZip.loadAsync(bytes);
  const entryNames = Object.keys(zip.files);

  if (entryNames.length > MAX_ZIP_ENTRIES) {
    throw new Error(`Archive exceeds maximum allowed entry count (${MAX_ZIP_ENTRIES}).`);
  }

  for (const entryName of entryNames) {
    if (!isSafeZipEntryPath(entryName)) {
      throw new Error(`Unsafe archive entry path rejected: "${entryName}".`);
    }
  }

  const manifestFile = zip.file("manifest.json");
  if (!manifestFile) {
    throw new Error("Invalid .ppk.zip container: missing manifest.json.");
  }

  const manifestBytes = await manifestFile.async("uint8array");
  if (manifestBytes.byteLength > MAX_ZIP_ENTRY_BYTES) {
    throw new Error("manifest.json exceeds maximum allowed size.");
  }
  const packet = loadPacketFromJson(new TextDecoder("utf-8").decode(manifestBytes));

  let totalBytes = manifestBytes.byteLength;
  const files: string[] = [];
  const attachmentPreviews: Record<string, string> = {};

  for (const name of entryNames) {
    const entry = zip.files[name];
    if (entry.dir) continue;
    files.push(name);
    if (name.startsWith("attachments/") && name.endsWith(".txt")) {
      const buf = await entry.async("uint8array");
      if (buf.byteLength > MAX_ZIP_ENTRY_BYTES) {
        throw new Error(`Archive entry "${name}" exceeds per-file size limit.`);
      }
      totalBytes += buf.byteLength;
      if (totalBytes > MAX_ZIP_TOTAL_BYTES) {
        throw new Error(`Archive exceeds total uncompressed size limit (${MAX_ZIP_TOTAL_BYTES} bytes).`);
      }
      attachmentPreviews[name] = new TextDecoder("utf-8").decode(buf);
    }
  }

  const ceqFile = zip.file("ceq_view.json");
  const ceqView = ceqFile ? (JSON.parse(await ceqFile.async("string")) as Record<string, unknown>) : null;

  const readmeFile = zip.file("README.txt");
  const readme = readmeFile ? await readmeFile.async("string") : null;

  return { packet, ceqView, readme, files, attachmentPreviews };
}
