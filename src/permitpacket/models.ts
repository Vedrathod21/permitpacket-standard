/**
 * Core data models for PERMITPACKET STANDARD (v1.1.0, backward-compatible with v1.0.0).
 * Aligned with CEQ NEPA & Permitting Data and Technology Standard (v1.2)
 * while adding a practical "packet" container for attachments, workflow,
 * audit trail, geospatial metadata, and paper-to-digital bridging.
 */

export const SCHEMA_VERSION = "1.1.0";

export enum PacketStatus {
  DRAFT = "draft",
  SUBMITTED = "submitted",
  UNDER_REVIEW = "under_review",
  ADDITIONAL_INFO_REQUIRED = "additional_info_required",
  RESUBMITTED = "resubmitted",
  APPROVED = "approved",
  DENIED = "denied",
  WITHDRAWN = "withdrawn",
  ARCHIVED = "archived",
}

export enum DocumentType {
  APPLICATION_FORM = "application_form",
  SITE_PLAN = "site_plan",
  DRAWINGS = "drawings",
  TECHNICAL_REPORT = "technical_report",
  ENVIRONMENTAL_ASSESSMENT = "environmental_assessment",
  EIS = "environmental_impact_statement",
  CATEGORICAL_EXCLUSION = "categorical_exclusion",
  OWNERSHIP_PROOF = "ownership_proof",
  INSURANCE = "insurance",
  LICENSE = "license",
  AFFIDAVIT = "affidavit",
  CALCULATION = "calculation",
  PHOTO = "photo",
  SCAN = "scan",
  OTHER = "other",
}

export enum SignatureType {
  ELECTRONIC = "electronic",
  WET_SCAN = "wet_scan",
  DIGITAL_CERTIFICATE = "digital_certificate",
  NOTARIZED_SCAN = "notarized_scan",
}

export type SignatureVerificationStatus =
  | "unverified_record"
  | "wet_scan_evidence"
  | "pending_pki_verification"
  | "provider_verified";

export type UserRole = "applicant" | "reviewer" | "admin" | "auditor";

export function utcNowIso(): string {
  return new Date().toISOString();
}

export function newId(prefix = "PP"): string {
  const raw = globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase();
  return `${prefix}-${raw}`;
}

export interface Applicant {
  id: string;
  name: string;
  organization: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  role: string; // applicant | agent | owner | contractor
  [key: string]: unknown;
}

export interface GeoBoundary {
  type: "Polygon";
  coordinates: number[][][];
  crs?: string; // default EPSG:4326
}

export interface Project {
  id: string;
  title: string;
  description: string;
  project_type: string | null;
  sector: string | null;
  location_description: string | null;
  latitude: number | null;
  longitude: number | null;
  boundary?: GeoBoundary | null;
  crs?: string; // default EPSG:4326
  lead_agency: string | null;
  cooperating_agencies: string[];
  status: string;
  sponsor: Applicant | null;
  estimated_value: number | null;
  start_date: string | null;
  end_date: string | null;
  [key: string]: unknown;
}

export interface Process {
  id: string;
  process_type: string; // e.g. "building_permit", "NEPA_EA", "wetland_permit"
  process_family: string | null;
  status: string;
  lead_agency: string | null;
  start_date: string | null;
  target_decision_date: string | null;
  federal_unique_id: string | null;
  permit_number?: string | null;
  [key: string]: unknown;
}

export interface DocumentRef {
  id: string;
  document_type: DocumentType;
  title: string;
  description: string | null;
  file_name: string | null;
  mime_type: string | null;
  page_count: number | null;
  checksum_sha256: string | null;
  is_scanned: boolean;
  ocr_status: string; // not_attempted | pending | completed | failed
  extracted_text_preview: string | null;
  keywords: string[];
  publication_date: string | null;
  version?: number;
  supersedes_id?: string | null;
  classification_confidence?: number | null;
  quality_score?: number | null;
  needs_human_review?: boolean;
  duplicate_of_id?: string | null;
  [key: string]: unknown;
}

export interface Attachment {
  id: string;
  document_ref_id: string;
  original_filename: string;
  stored_path: string; // relative path inside packet container
  size_bytes: number;
  mime_type: string;
  uploaded_at: string;
  is_primary: boolean;
  checksum_sha256?: string | null;
  retention_policy?: string | null;
  custom_source_path?: string;
  content_base64?: string;
  [key: string]: unknown;
}

export interface SignatureBlock {
  id: string;
  signer_name: string;
  signer_role: string;
  signature_type: SignatureType;
  signed_at: string | null;
  document_ref_id: string | null;
  certificate_info: string | null;
  notes: string | null;
  verification_status?: SignatureVerificationStatus;
  document_checksum_sha256?: string | null;
  [key: string]: unknown;
}

export interface WorkflowEvent {
  id: string;
  from_status: PacketStatus | null;
  to_status: PacketStatus;
  actor: string;
  actor_role: UserRole;
  reason: string;
  timestamp: string;
}

export interface ReviewTask {
  id: string;
  title: string;
  assignee: string;
  status: "open" | "in_progress" | "completed";
  due_date: string | null;
  notes: string | null;
  created_at: string;
}

export interface PacketComment {
  id: string;
  author: string;
  author_role: UserRole;
  body: string;
  created_at: string;
}

export interface AuditEvent {
  id: string;
  action: string;
  actor: string;
  actor_role: UserRole;
  resource_id: string;
  outcome: "success" | "denied" | "error";
  summary: string;
  timestamp: string;
}

export interface PacketManifest {
  packet_id: string;
  standard_version: string;
  schema_version?: string;
  created_at: string;
  updated_at: string;
  status: PacketStatus;
  title: string;
  description: string | null;
  jurisdiction: string | null;
  permit_type: string | null;
  rule_profile?: string;
  assigned_reviewer?: string | null;
  brand: string;
  brand_tagline: string;
  schema_ref: string;
  data_record_version: string;
  data_source_agency: string | null;
  data_source_system: string;
  last_updated: string;
  [key: string]: unknown;
}

export interface PermitPacket {
  manifest: PacketManifest;
  project: Project;
  processes: Process[];
  applicants: Applicant[];
  documents: DocumentRef[];
  attachments: Attachment[];
  signatures: SignatureBlock[];
  custom_fields: Record<string, unknown>;
  notes: string[];
  workflow_history?: WorkflowEvent[];
  tasks?: ReviewTask[];
  comments?: PacketComment[];
  audit_log?: AuditEvent[];
  [key: string]: unknown;
}

export interface CeqCompatibleView {
  project: Project;
  processes: Process[];
  documents: DocumentRef[];
  applicants: Applicant[];
  packet_id: string;
  status: string;
  standard: string;
  schema_version: string;
}

export function createManifest(title: string, description?: string | null): PacketManifest {
  const now = utcNowIso();
  return {
    packet_id: newId("PKT"),
    standard_version: "1.0.0",
    schema_version: SCHEMA_VERSION,
    created_at: now,
    updated_at: now,
    status: PacketStatus.DRAFT,
    title,
    description: description || null,
    jurisdiction: null,
    permit_type: null,
    rule_profile: "default",
    assigned_reviewer: null,
    brand: "Cloud Dynasty",
    brand_tagline: "Beyond Boundaries. Beyond Time.",
    schema_ref: "https://clouddynasty.example/standards/permitpacket/v1",
    data_record_version: "1",
    data_source_agency: null,
    data_source_system: "PermitPacket-CloudDynasty",
    last_updated: now,
  };
}

export function toCeqCompatible(packet: PermitPacket): CeqCompatibleView {
  return {
    project: packet.project,
    processes: packet.processes,
    documents: packet.documents,
    applicants: packet.applicants,
    packet_id: packet.manifest.packet_id,
    status: packet.manifest.status,
    standard: "PermitPacket-1.0 + CEQ-NEPA-Permitting-v1.2",
    schema_version: packet.manifest.schema_version ?? SCHEMA_VERSION,
  };
}

export function touchManifest(packet: PermitPacket): void {
  const now = utcNowIso();
  packet.manifest.updated_at = now;
  packet.manifest.last_updated = now;
}

/**
 * Backward-compatible migration helper: upgrades any v1.0.0 packet payload
 * to v1.1.0 enterprise structure without discarding existing fields.
 */
export function migratePacket(raw: PermitPacket): PermitPacket {
  const packet = structuredClone(raw);
  packet.manifest.schema_version = packet.manifest.schema_version ?? SCHEMA_VERSION;
  packet.manifest.rule_profile = packet.manifest.rule_profile ?? (packet.manifest.permit_type || "default");
  packet.manifest.assigned_reviewer = packet.manifest.assigned_reviewer ?? null;

  packet.project.crs = packet.project.crs ?? "EPSG:4326";
  packet.project.cooperating_agencies = packet.project.cooperating_agencies ?? [];
  packet.processes = packet.processes ?? [];
  packet.applicants = packet.applicants ?? [];
  packet.documents = (packet.documents ?? []).map((doc) => ({
    ...doc,
    version: doc.version ?? 1,
    keywords: doc.keywords ?? [],
    needs_human_review: doc.needs_human_review ?? (doc.is_scanned && doc.ocr_status !== "completed"),
  }));
  packet.attachments = packet.attachments ?? [];
  packet.signatures = (packet.signatures ?? []).map((sig) => ({
    ...sig,
    verification_status:
      sig.verification_status ??
      (sig.signature_type === SignatureType.WET_SCAN || sig.signature_type === SignatureType.NOTARIZED_SCAN
        ? "wet_scan_evidence"
        : sig.signature_type === SignatureType.DIGITAL_CERTIFICATE
          ? "pending_pki_verification"
          : "unverified_record"),
  }));
  packet.custom_fields = packet.custom_fields ?? {};
  packet.notes = packet.notes ?? [];
  packet.workflow_history = packet.workflow_history ?? [
    {
      id: newId("WFE"),
      from_status: null,
      to_status: packet.manifest.status,
      actor: "system-migration",
      actor_role: "admin",
      reason: `Baseline state migrated to schema v${SCHEMA_VERSION}`,
      timestamp: packet.manifest.created_at ?? utcNowIso(),
    },
  ];
  packet.tasks = packet.tasks ?? [];
  packet.comments = packet.comments ?? [];
  packet.audit_log = packet.audit_log ?? [];
  return packet;
}
