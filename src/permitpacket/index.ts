/**
 * PERMITPACKET STANDARD
 * Cloud Dynasty · Beyond Boundaries. Beyond Time.
 */

export const VERSION = "1.0.0";
export const BRAND = "Cloud Dynasty";
export const TAGLINE = "Beyond Boundaries. Beyond Time.";

export {
  PacketStatus,
  DocumentType,
  SignatureType,
  utcNowIso,
  newId,
  createManifest,
  toCeqCompatible,
  touchManifest,
} from "./models";

export type {
  Applicant,
  Project,
  Process,
  DocumentRef,
  Attachment,
  SignatureBlock,
  PacketManifest,
  PermitPacket,
  CeqCompatibleView,
} from "./models";

export { PacketBuilder, guessMime } from "./builder";
export type {
  ProjectInput,
  ApplicantInput,
  ProcessInput,
  DocumentInput,
  SignatureInput,
  AttachmentDataInput,
} from "./builder";

export { PacketValidator } from "./validator";
export type { IssueLevel, ValidationIssue, ValidationResult } from "./validator";

export { AttachmentExtractor } from "./extractor";
export type { ExtractedFileInfo } from "./extractor";

export {
  buildReadme,
  serializePacketJson,
  serializePacketZip,
  loadPacketFromJson,
  loadPacketFromZip,
} from "./serializer";
export type { LoadedZipResult } from "./serializer";
