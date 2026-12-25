/**
 * PacketValidator – schema and business-rule validation.
 */

import { DocumentType, PacketStatus, type PermitPacket } from "./models";

export type IssueLevel = "error" | "warning" | "info";

export interface ValidationIssue {
  level: IssueLevel;
  code: string;
  message: string;
  path: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

export class PacketValidator {
  public readonly strict: boolean;

  constructor(strict = true) {
    this.strict = strict;
  }

  validate(packet: PermitPacket): ValidationResult {
    const issues: ValidationIssue[] = [];

    // Manifest
    if (!packet.manifest?.title || !packet.manifest.title.trim()) {
      issues.push({
        level: "error",
        code: "MANIFEST_TITLE",
        message: "Packet title is required",
        path: "manifest.title",
      });
    }
    if (!packet.manifest?.packet_id) {
      issues.push({
        level: "error",
        code: "MANIFEST_ID",
        message: "Packet ID is missing",
        path: "manifest.packet_id",
      });
    }

    // Project
    if (!packet.project?.title) {
      issues.push({
        level: "error",
        code: "PROJECT_TITLE",
        message: "Project title is required",
        path: "project.title",
      });
    }
    if (!packet.project?.description) {
      issues.push({
        level: "error",
        code: "PROJECT_DESC",
        message: "Project description is required",
        path: "project.description",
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
      });
    } else {
      applicants.forEach((app, i) => {
        if (!app.name || !app.name.trim()) {
          issues.push({
            level: "error",
            code: "APPLICANT_NAME",
            message: "Applicant name required",
            path: `applicants[${i}]`,
          });
        }
      });
    }

    // Processes recommended
    const processes = packet.processes ?? [];
    if (processes.length === 0) {
      issues.push({
        level: "warning",
        code: "NO_PROCESS",
        message: "No process defined. Recommend at least one (e.g. building_permit, NEPA_EA).",
        path: "processes",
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
        });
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
        });
      }
    }

    // Status-specific
    if (packet.manifest?.status === PacketStatus.SUBMITTED) {
      if (signatures.length === 0) {
        issues.push({
          level: "warning",
          code: "SUBMITTED_NO_SIG",
          message: "Submitted packets should normally include at least one signature.",
          path: "signatures",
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
        });
      }
    }

    // Location recommendation
    if (
      packet.project?.latitude === null ||
      packet.project?.latitude === undefined ||
      packet.project?.longitude === null ||
      packet.project?.longitude === undefined
    ) {
      issues.push({
        level: "info",
        code: "NO_GEO",
        message: "No latitude/longitude provided. GIS data improves review interoperability.",
        path: "project",
      });
    }

    const errors = issues.filter((i) => i.level === "error");
    return {
      valid: errors.length === 0,
      issues,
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
