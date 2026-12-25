/**
 * Core data models for PERMITPACKET STANDARD.
 * Aligned with CEQ NEPA & Permitting Data and Technology Standard (v1.2)
 * while adding a practical "packet" container for attachments and
 * paper-to-digital bridging.
 */

export enum PacketStatus {
  DRAFT = "draft",
  SUBMITTED = "submitted",
  UNDER_REVIEW = "under_review",
  ADDITIONAL_INFO_REQUIRED = "additional_info_required",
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

export interface Project {
  id: string;
  title: string;
  description: string;
  project_type: string | null;
  sector: string | null;
  location_description: string | null;
  latitude: number | null;
  longitude: number | null;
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
  custom_source_path?: string;
  /** Optional UTF-8 text or base64 content payload stored in memory for zip serialization */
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
  [key: string]: unknown;
}

export interface PacketManifest {
  packet_id: string;
  standard_version: string;
  created_at: string;
  updated_at: string;
  status: PacketStatus;
  title: string;
  description: string | null;
  jurisdiction: string | null;
  permit_type: string | null;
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
}

export function createManifest(title: string, description?: string | null): PacketManifest {
  const now = utcNowIso();
  return {
    packet_id: newId("PKT"),
    standard_version: "1.0.0",
    created_at: now,
    updated_at: now,
    status: PacketStatus.DRAFT,
    title,
    description: description || null,
    jurisdiction: null,
    permit_type: null,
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
  };
}

export function touchManifest(packet: PermitPacket): void {
  const now = utcNowIso();
  packet.manifest.updated_at = now;
  packet.manifest.last_updated = now;
}
