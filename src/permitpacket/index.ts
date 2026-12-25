/**
 * PERMITPACKET STANDARD
 * Cloud Dynasty · Beyond Boundaries. Beyond Time.
 */

export const VERSION = "1.1.0";
export const BRAND = "Cloud Dynasty";
export const TAGLINE = "Beyond Boundaries. Beyond Time.";

export {
  SCHEMA_VERSION,
  PacketStatus,
  DocumentType,
  SignatureType,
  utcNowIso,
  newId,
  createManifest,
  toCeqCompatible,
  touchManifest,
  migratePacket,
} from "./models";

export type {
  Applicant,
  GeoBoundary,
  Project,
  Process,
  DocumentRef,
  Attachment,
  SignatureBlock,
  SignatureVerificationStatus,
  UserRole,
  WorkflowEvent,
  ReviewTask,
  PacketComment,
  AuditEvent,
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

export { PacketValidator, RULE_PROFILES, computeCompletenessPct } from "./validator";
export type { IssueLevel, ValidationIssue, ValidationResult, RuleProfile } from "./validator";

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

export { parseScannedFormText } from "./parser";
export type { ParsedFormFields } from "./parser";

export {
  ALLOWED_ATTACHMENT_EXTENSIONS,
  MAX_ATTACHMENT_BYTES,
  MAX_ZIP_ENTRIES,
  MAX_ZIP_ENTRY_BYTES,
  MAX_ZIP_TOTAL_BYTES,
  sanitizeFilename,
  isSafeZipEntryPath,
  isAllowedAttachmentExtension,
  verifyFileBuffer,
  createAuditEvent,
} from "./security";
export type { FileVerificationResult } from "./security";

export {
  ALLOWED_TRANSITIONS,
  getAllowedNextStatuses,
  checkTransition,
  applyWorkflowTransition,
} from "./workflow";
export type { TransitionCheck } from "./workflow";

export {
  localTextOcrProvider,
  classifyDocument,
  extractPermitNumbers,
  extractDates,
  extractAgencies,
  analyzeDocumentDeterministic,
  detectDuplicateDocuments,
} from "./intelligence";
export type {
  OcrProvider,
  DocumentIntelligenceReport,
  DuplicateGroup,
} from "./intelligence";

export {
  validateCoordinates,
  validateBoundary,
  packetToGeoJson,
  parseGeoJsonImport,
} from "./geo";
export type { GeoValidationResult } from "./geo";

export { computeAnalytics, exportPacketsCsv } from "./analytics";
export type { AnalyticsSummary } from "./analytics";

export {
  registerValidationPlugin,
  unregisterValidationPlugin,
  clearValidationPlugins,
  listValidationPlugins,
  runValidationPlugins,
} from "./plugins";
export type { ValidationRulePlugin, PluginSummary } from "./plugins";

export { buildPermitPacketJsonSchema } from "./schema";
