/**
 * Serialize / deserialize PermitPacket to a portable .ppk.zip container
 * or pure JSON.
 */

import JSZip from "jszip";
import { type PermitPacket, toCeqCompatible } from "./models";
import { PacketValidator } from "./validator";

export function buildReadme(packet: PermitPacket): string {
  return `PERMITPACKET STANDARD
Cloud Dynasty · Beyond Boundaries. Beyond Time.

Packet ID:     ${packet.manifest.packet_id}
Title:         ${packet.manifest.title}
Status:        ${packet.manifest.status}
Standard:      PermitPacket v${packet.manifest.standard_version}
Schema:        ${packet.manifest.schema_ref}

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
    const provided = attachmentContents[att.stored_path] ?? attachmentContents[att.original_filename];
    if (provided !== undefined) {
      zip.file(att.stored_path, provided);
    } else if (att.content_base64) {
      zip.file(att.stored_path, att.content_base64, { base64: true });
    } else {
      zip.file(
        att.stored_path,
        `[Attachment placeholder for ${att.original_filename}]\n`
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
  return data;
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
  const manifestFile = zip.file("manifest.json");
  if (!manifestFile) {
    throw new Error("Invalid .ppk.zip container: missing manifest.json.");
  }

  const manifestText = await manifestFile.async("string");
  const packet = loadPacketFromJson(manifestText);

  const ceqFile = zip.file("ceq_view.json");
  const ceqView = ceqFile ? (JSON.parse(await ceqFile.async("string")) as Record<string, unknown>) : null;

  const readmeFile = zip.file("README.txt");
  const readme = readmeFile ? await readmeFile.async("string") : null;

  const files = Object.keys(zip.files).filter((name) => !zip.files[name].dir);
  const attachmentPreviews: Record<string, string> = {};

  for (const name of files) {
    if (name.startsWith("attachments/") && name.endsWith(".txt")) {
      attachmentPreviews[name] = await zip.files[name].async("string");
    }
  }

  return { packet, ceqView, readme, files, attachmentPreviews };
}
