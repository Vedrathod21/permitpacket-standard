/**
 * JSON Schema (Draft 2020-12) generator for PermitPacket v1.1.0 payloads.
 * Enables external agency validators, ETL pipelines, and CI checks to validate
 * packet manifests independently of this TypeScript runtime.
 */

import { DocumentType, PacketStatus, SCHEMA_VERSION, SignatureType } from "./models";

export function buildPermitPacketJsonSchema() {
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: `https://permitpacket.standard/schemas/permitpacket-${SCHEMA_VERSION}.json`,
    title: "PERMITPACKET STANDARD Manifest",
    description:
      "Structured permit application packet schema (Cloud Dynasty v1.1.0), aligned with CEQ NEPA & Permitting Data and Technology Standard v1.2 entities.",
    type: "object",
    required: ["manifest", "project", "applicants", "processes", "documents", "attachments", "signatures"],
    properties: {
      manifest: {
        type: "object",
        required: ["packet_id", "title", "status", "schema_version"],
        properties: {
          packet_id: { type: "string", minLength: 1 },
          schema_version: { type: "string", const: SCHEMA_VERSION },
          title: { type: "string", minLength: 1 },
          description: { type: ["string", "null"] },
          status: { type: "string", enum: Object.values(PacketStatus) },
          jurisdiction: { type: ["string", "null"] },
          permit_type: { type: ["string", "null"] },
          rule_profile: { type: ["string", "null"] },
          created_at: { type: "string" },
          updated_at: { type: "string" },
          notes: { type: "array", items: { type: "string" } },
          custom: { type: "object" },
        },
      },
      project: {
        type: "object",
        required: ["id", "title", "description"],
        properties: {
          id: { type: "string" },
          title: { type: "string", minLength: 1 },
          description: { type: "string", minLength: 1 },
          project_type: { type: ["string", "null"] },
          sector: { type: ["string", "null"] },
          address: { type: ["string", "null"] },
          latitude: { type: ["number", "null"], minimum: -90, maximum: 90 },
          longitude: { type: ["number", "null"], minimum: -180, maximum: 180 },
          crs: { type: ["string", "null"] },
          boundary: {
            type: ["object", "null"],
            properties: {
              type: { type: "string", const: "Polygon" },
              crs: { type: "string" },
              coordinates: { type: "array" },
            },
          },
          lead_agency: { type: ["string", "null"] },
          estimated_value: { type: ["number", "null"], minimum: 0 },
          start_date: { type: ["string", "null"] },
          end_date: { type: ["string", "null"] },
        },
      },
      applicants: {
        type: "array",
        minItems: 1,
        items: {
          type: "object",
          required: ["id", "name"],
          properties: {
            id: { type: "string" },
            name: { type: "string", minLength: 1 },
            organization: { type: ["string", "null"] },
            email: { type: ["string", "null"] },
            phone: { type: ["string", "null"] },
            role: { type: "string" },
          },
        },
      },
      processes: {
        type: "array",
        items: {
          type: "object",
          required: ["id", "process_type"],
          properties: {
            id: { type: "string" },
            process_type: { type: "string" },
            process_family: { type: ["string", "null"] },
            lead_agency: { type: ["string", "null"] },
            status: { type: ["string", "null"] },
          },
        },
      },
      documents: {
        type: "array",
        items: {
          type: "object",
          required: ["id", "document_type", "title"],
          properties: {
            id: { type: "string" },
            document_type: { type: "string", enum: Object.values(DocumentType) },
            title: { type: "string" },
            file_name: { type: ["string", "null"] },
            checksum_sha256: { type: ["string", "null"] },
            is_scanned: { type: "boolean" },
            ocr_status: { type: "string" },
            version: { type: "integer", minimum: 1 },
            duplicate_of_id: { type: ["string", "null"] },
            quality_score: { type: ["number", "null"], minimum: 0, maximum: 100 },
            needs_human_review: { type: "boolean" },
          },
        },
      },
      attachments: {
        type: "array",
        items: {
          type: "object",
          required: ["id", "document_ref_id", "original_filename", "stored_path"],
          properties: {
            id: { type: "string" },
            document_ref_id: { type: "string" },
            original_filename: { type: "string" },
            stored_path: { type: "string" },
            size_bytes: { type: "integer", minimum: 0 },
            checksum_sha256: { type: ["string", "null"] },
          },
        },
      },
      signatures: {
        type: "array",
        items: {
          type: "object",
          required: ["id", "signer_name", "signature_type"],
          properties: {
            id: { type: "string" },
            signer_name: { type: "string" },
            signer_role: { type: ["string", "null"] },
            signature_type: { type: "string", enum: Object.values(SignatureType) },
            verification_status: {
              type: "string",
              enum: [
                "unverified_record",
                "wet_scan_evidence",
                "pending_pki_verification",
                "provider_verified",
              ],
            },
          },
        },
      },
      workflow_history: { type: "array" },
      tasks: { type: "array" },
      comments: { type: "array" },
      audit_log: { type: "array" },
    },
  };
}
