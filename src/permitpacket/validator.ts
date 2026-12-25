/**
 * PacketValidator – enterprise schema, integrity, cross-document,
 * geospatial, and jurisdiction-profile rule validation.
 */

import { DocumentType, PacketStatus, type PermitPacket } from "./models";
import { validateBoundary, validateCoordinates } from "./geo";
import { detectDuplicateDocuments } from "./intelligence";
import { runValidationPlugins } from "./plugins";

export type IssueLevel = "error" | "warning" | "info";

export interface ValidationIssue {
  level: IssueLevel;
  code: string;
  message: string;
  path: string;
  affected_field?: string;
  source_document?: string;
  suggested_correction?: string;
  status?: "open" | "advisory";
}

export interface ValidationResult {
  valid: boolean;
  rule_profile: string;
  issues: ValidationIssue[];
  completeness_pct: number;
}

export interface RuleProfile {
  id: string;
  label: string;
  required_document_types: DocumentType[];
  require_geo: boolean;
  require_signature_on_submit: boolean;
}

export const RULE_PROFILES: Record<string, RuleProfile> = {
  default: {
    id: "default",
    label: "Standard Packet Rules",
    required_document_types: [],
    require_geo: false,
    require_signature_on_submit: true,
  },
  building_and_environmental: {
    id: "building_and_environmental",
    label: "Building & Environmental Review",
    required_document_types: [DocumentType.APPLICATION_FORM, DocumentType.SITE_PLAN],
    require_geo: true,
    require_signature_on_submit: true,
  },
  environmental_review: {
    id: "environmental_review",
    label: "NEPA / Environmental Review",
    required_document_types: [
      DocumentType.APPLICATION_FORM,
      DocumentType.TECHNICAL_REPORT,
    ],
    require_geo: true,
    require_signature_on_submit: true,
  },
  renewable_energy_solar: {
    id: "renewable_energy_solar",
    label: "Renewable Energy (Solar)",
    required_document_types: [
      DocumentType.APPLICATION_FORM,
      DocumentType.SITE_PLAN,
      DocumentType.DRAWINGS,
    ],
    require_geo: true,
    require_signature_on_submit: true,
  },
};

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

export function computeCompletenessPct(packet: PermitPacket): number {
  const checks = [
    Boolean(packet.manifest?.title?.trim()),
    Boolean(packet.manifest?.jurisdiction?.trim()),
    Boolean(packet.project?.title?.trim()),
    Boolean(packet.project?.description?.trim()),
    packet.project?.latitude !== null && packet.project?.longitude !== null,
    (packet.applicants?.length ?? 0) > 0,
    (packet.processes?.length ?? 0) > 0,
    (packet.documents?.length ?? 0) > 0,
    (packet.attachments?.length ?? 0) > 0,
    (packet.signatures?.length ?? 0) > 0,
  ];
  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}

export class PacketValidator {
  public readonly strict: boolean;

  constructor(strict = true) {
    this.strict = strict;
  }

  validate(packet: PermitPacket, profileOverride?: string): ValidationResult {
    const issues: ValidationIssue[] = [];
    const profileKey =
      profileOverride ??
      packet.manifest?.rule_profile ??
      packet.manifest?.permit_type ??
      "default";
    const profile = RULE_PROFILES[profileKey] ?? RULE_PROFILES.default;

    // Manifest
    if (!packet.manifest?.title || !packet.manifest.title.trim()) {
      issues.push({
        level: "error",
        code: "MANIFEST_TITLE",
        message: "Packet title is required",
        path: "manifest.title",
        affected_field: "manifest.title",
        suggested_correction: "Provide a descriptive packet title.",
        status: "open",
      });
    }
    if (!packet.manifest?.packet_id) {
      issues.push({
        level: "error",
        code: "MANIFEST_ID",
        message: "Packet ID is missing",
        path: "manifest.packet_id",
        affected_field: "manifest.packet_id",
        suggested_correction: "Assign a stable identifier (e.g. PKT-XXXXXXXXXXXX).",
        status: "open",
      });
    }

    // Project
    if (!packet.project?.title) {
      issues.push({
        level: "error",
        code: "PROJECT_TITLE",
        message: "Project title is required",
        path: "project.title",
        affected_field: "project.title",
        suggested_correction: "Enter the project name or extract it via Scan Bridge.",
        status: "open",
      });
    }
    if (!packet.project?.description) {
      issues.push({
        level: "error",
        code: "PROJECT_DESC",
        message: "Project description is required",
        path: "project.description",
        affected_field: "project.description",
        suggested_correction: "Describe the scope, size, and purpose of the project.",
        status: "open",
      });
    }

    // Project dates
    if (packet.project?.start_date && !isValidIsoDate(packet.project.start_date)) {
      issues.push({
        level: "warning",
        code: "PROJECT_START_DATE_FORMAT",
        message: `Invalid project start_date format "${packet.project.start_date}". Use YYYY-MM-DD.`,
        path: "project.start_date",
        affected_field: "project.start_date",
        suggested_correction: "Format date using ISO 8601 (YYYY-MM-DD).",
        status: "open",
      });
    }
    if (packet.project?.end_date && !isValidIsoDate(packet.project.end_date)) {
      issues.push({
        level: "warning",
        code: "PROJECT_END_DATE_FORMAT",
        message: `Invalid project end_date format "${packet.project.end_date}". Use YYYY-MM-DD.`,
        path: "project.end_date",
        affected_field: "project.end_date",
        suggested_correction: "Format date using ISO 8601 (YYYY-MM-DD).",
        status: "open",
      });
    }

    // Estimated value sanity
    if (
      packet.project?.estimated_value !== null &&
      packet.project?.estimated_value !== undefined &&
      packet.project.estimated_value < 0
    ) {
      issues.push({
        level: "error",
        code: "PROJECT_NEGATIVE_VALUE",
        message: "Estimated project value cannot be negative.",
        path: "project.estimated_value",
        affected_field: "project.estimated_value",
        suggested_correction: "Enter a non-negative USD valuation.",
        status: "open",
      });
    }

    // Applicants
    const applicants = packet.applicants ?? [];
    if (applicants.length === 0) {
      issues.push({
        level: "error",
        code: "NO_APPLICANT",
        message: "At least one applicant is required",
        path: "applicants",
        affected_field: "applicants",
        suggested_correction: "Add the primary applicant or project sponsor.",
        status: "open",
      });
    } else {
      applicants.forEach((app, i) => {
        if (!app.name || !app.name.trim()) {
          issues.push({
            level: "error",
            code: "APPLICANT_NAME",
            message: "Applicant name required",
            path: `applicants[${i}]`,
            affected_field: `applicants[${i}].name`,
            suggested_correction: "Enter the applicant's full name.",
            status: "open",
          });
        }
        if (app.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(app.email)) {
          issues.push({
            level: "warning",
            code: "APPLICANT_EMAIL_FORMAT",
            message: `Applicant "${app.name}" has an invalid email format ("${app.email}").`,
            path: `applicants[${i}].email`,
            affected_field: `applicants[${i}].email`,
            suggested_correction: "Verify and update the email address.",
            status: "open",
          });
        }
      });
    }

    // Processes
    const processes = packet.processes ?? [];
    if (processes.length === 0) {
      issues.push({
        level: "warning",
        code: "NO_PROCESS",
        message: "No process defined. Recommend at least one (e.g. building_permit, NEPA_EA).",
        path: "processes",
        affected_field: "processes",
        suggested_correction: "Add at least one permitting or NEPA review process.",
        status: "open",
      });
    }

    // Documents / attachments consistency
    const documents = packet.documents ?? [];
    const attachments = packet.attachments ?? [];
    const docIds = new Set(documents.map((d) => d.id));
    for (const att of attachments) {
      if (!docIds.has(att.document_ref_id)) {
        issues.push({
          level: "error",
          code: "ORPHAN_ATTACHMENT",
          message: `Attachment ${att.id} references missing document ${att.document_ref_id}`,
          path: "attachments",
          affected_field: `attachments.${att.id}.document_ref_id`,
          source_document: att.original_filename,
          suggested_correction: "Re-link attachment to a valid DocumentRef or remove it.",
          status: "open",
        });
      }
    }

    // Duplicate SHA-256 detection
    const dupes = detectDuplicateDocuments(packet);
    for (const group of dupes) {
      issues.push({
        level: "warning",
        code: "DUPLICATE_DOCUMENT",
        message: `Duplicate file checksum detected across ${group.document_ids.length} documents: ${group.titles.join(", ")}.`,
        path: "documents",
        affected_field: "documents.checksum_sha256",
        source_document: group.titles[0],
        suggested_correction: "Confirm whether duplicate attachment should be superseded or removed.",
        status: "advisory",
      });
    }

    // Cross-document consistency check (scanned text preview vs project title)
    for (const doc of documents) {
      if (doc.extracted_text_preview && doc.is_scanned) {
        const match = doc.extracted_text_preview.match(/^project\s*:\s*(.+)$/im);
        if (match && packet.project?.title) {
          const formProj = match[1].trim().toLowerCase();
          const pktProj = packet.project.title.trim().toLowerCase();
          if (formProj && pktProj && !pktProj.includes(formProj) && !formProj.includes(pktProj)) {
            issues.push({
              level: "warning",
              code: "CROSS_DOC_PROJECT_MISMATCH",
              message: `Scanned document "${doc.title}" lists Project "${match[1].trim()}", which differs from "${packet.project.title}".`,
              path: "project.title",
              affected_field: "project.title",
              source_document: doc.file_name ?? doc.title,
              suggested_correction: "Verify both documents reference the same project name.",
              status: "advisory",
            });
          }
        }
      }
    }

    // Signature checks
    const signatures = packet.signatures ?? [];
    for (const sig of signatures) {
      if (!sig.signer_name || !sig.signer_name.trim()) {
        issues.push({
          level: "error",
          code: "SIG_NAME",
          message: "Signer name required",
          path: "signatures",
          affected_field: `signatures.${sig.id}.signer_name`,
          suggested_correction: "Provide the signatory's full name.",
          status: "open",
        });
      }
      if (sig.document_ref_id && !docIds.has(sig.document_ref_id)) {
        issues.push({
          level: "warning",
          code: "SIG_ORPHAN_DOC",
          message: `Signature ${sig.id} references missing document ${sig.document_ref_id}.`,
          path: "signatures",
          affected_field: `signatures.${sig.id}.document_ref_id`,
          suggested_correction: "Link signature to an existing document in this packet.",
          status: "open",
        });
      }
    }

    // Profile-specific required document checks
    for (const reqType of profile.required_document_types) {
      if (!documents.some((d) => d.document_type === reqType)) {
        issues.push({
          level: "warning",
          code: "MISSING_REQUIRED_DOC",
          message: `Profile "${profile.label}" recommends a "${reqType.replace(/_/g, " ")}" document.`,
          path: "documents",
          affected_field: "documents",
          suggested_correction: `Attach or register a ${reqType.replace(/_/g, " ")} document.`,
          status: "advisory",
        });
      }
    }

    // Status-specific rules
    if (
      packet.manifest?.status === PacketStatus.SUBMITTED ||
      packet.manifest?.status === PacketStatus.RESUBMITTED
    ) {
      if (profile.require_signature_on_submit && signatures.length === 0) {
        issues.push({
          level: "warning",
          code: "SUBMITTED_NO_SIG",
          message: "Submitted packets should normally include at least one signature.",
          path: "signatures",
          affected_field: "signatures",
          suggested_correction: "Record an electronic or wet-scan signature block.",
          status: "open",
        });
      }
      if (
        attachments.length === 0 &&
        !documents.some((d) => d.document_type === DocumentType.APPLICATION_FORM)
      ) {
        issues.push({
          level: "warning",
          code: "SUBMITTED_NO_FORM",
          message: "Submitted packet lacks an application form or attachments.",
          path: "documents",
          affected_field: "documents",
          suggested_correction: "Attach the signed application form.",
          status: "open",
        });
      }
    }

    // Geospatial validation
    const coordCheck = validateCoordinates(packet.project?.latitude ?? null, packet.project?.longitude ?? null);
    for (const msg of coordCheck.issues) {
      issues.push({
        level: "error",
        code: "INVALID_GEO",
        message: msg,
        path: "project",
        affected_field: "project.latitude / project.longitude",
        suggested_correction: "Provide valid WGS84 coordinates (lat -90..90, lon -180..180).",
        status: "open",
      });
    }

    if (packet.project?.boundary) {
      const boundaryCheck = validateBoundary(packet.project.boundary);
      for (const msg of boundaryCheck.issues) {
        issues.push({
          level: "error",
          code: "INVALID_BOUNDARY",
          message: msg,
          path: "project.boundary",
          affected_field: "project.boundary",
          suggested_correction: "Provide a closed GeoJSON Polygon in WGS84 coordinates.",
          status: "open",
        });
      }
    }

    if (packet.project?.latitude === null || packet.project?.longitude === null) {
      issues.push({
        level: profile.require_geo ? "warning" : "info",
        code: "NO_GEO",
        message: "No latitude/longitude provided. GIS data improves review interoperability.",
        path: "project",
        affected_field: "project.latitude / project.longitude",
        suggested_correction: "Enter coordinates or import a GeoJSON site boundary.",
        status: "advisory",
      });
    }

    // Run registered validation plugins
    const pluginIssues = runValidationPlugins(packet, profile.id);
    if (pluginIssues.length > 0) {
      issues.push(...pluginIssues);
    }

    const errors = issues.filter((i) => i.level === "error");
    return {
      valid: errors.length === 0,
      rule_profile: profile.id,
      issues,
      completeness_pct: computeCompletenessPct(packet),
    };
  }

  assertValid(packet: PermitPacket): void {
    const { valid, issues } = this.validate(packet);
    if (!valid) {
      const msgs = issues
        .filter((i) => i.level === "error")
        .map((i) => `[${i.level.toUpperCase()}] ${i.code}: ${i.message}`)
        .join("; ");
      throw new Error(`PermitPacket validation failed: ${msgs}`);
    }
  }
}
