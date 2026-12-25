/**
 * Pluggable PacketRepository & BlobStorage adapter contract.
 * Currently backed by local atomic file storage (server/store.ts).
 * Multi-node deployments can swap in PostgreSQL/S3/GCS adapters implementing
 * this exact interface without modifying domain logic or Express routes.
 */

import type { PermitPacket } from "../src/permitpacket/index";
import {
  deletePacketAttachmentsFromDisk,
  getPersistenceMode,
  loadLocalStore,
  saveAttachmentToDisk,
  savePacketsToDisk,
} from "./store";

export interface RepositoryStatus {
  mode: string;
  external_database_configured: boolean;
  external_storage_configured: boolean;
  notes?: string;
}

export interface PacketRepository {
  readonly mode: string;
  status(): RepositoryStatus;
  persistPackets(packets: Map<string, PermitPacket>): void;
  persistAttachment(packetId: string, storedPath: string, bytes: Uint8Array): void;
  removeAttachments(packetId: string): void;
  loadAll(): {
    packets: Map<string, PermitPacket>;
    attachments: Map<string, Map<string, Uint8Array>>;
  };
}

export const localFileRepository: PacketRepository = {
  mode: getPersistenceMode(),
  status() {
    const dbUrlSet = Boolean(process.env.DATABASE_URL?.trim());
    const bucketSet = Boolean(process.env.STORAGE_BUCKET?.trim());
    return {
      mode: getPersistenceMode(),
      external_database_configured: dbUrlSet,
      external_storage_configured: bucketSet,
      notes:
        dbUrlSet || bucketSet
          ? "External DATABASE_URL / STORAGE_BUCKET detected; wire a managed cloud adapter module to replace localFileRepository."
          : "Running on atomic local file storage (data/packets.json + data/attachments/).",
    };
  },
  loadAll: loadLocalStore,
  persistPackets: savePacketsToDisk,
  persistAttachment: saveAttachmentToDisk,
  removeAttachments: deletePacketAttachmentsFromDisk,
};
