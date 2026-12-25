import { GoogleGenAI } from "@google/genai";
import type { PermitPacket } from "../src/permitpacket/index";

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error("GEMINI_API_KEY_MISSING");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

export interface AiDocumentAnalysis {
  document_type: string;
  confidence: number;
  summary: string;
  project_title: string | null;
  applicant_name: string | null;
  applicant_organization: string | null;
  jurisdiction: string | null;
  agency_names: string[];
  permit_numbers: string[];
  dates_found: string[];
  missing_or_unclear: string[];
  needs_human_review: boolean;
  advisory_notice: string;
}

export interface AiValidationAdvisory {
  overall_assessment: string;
  findings: {
    severity: "error" | "warning" | "info";
    code: string;
    field: string;
    message: string;
    suggested_correction: string;
    source_reference: string;
  }[];
  needs_human_review: boolean;
  advisory_notice: string;
}

export async function analyzeDocumentWithGemini(
  filename: string,
  text: string
): Promise<AiDocumentAnalysis> {
  const ai = getClient();
  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    store: false,
    system_instruction:
      "You are an enterprise permitting document analyst. Extract ONLY facts explicitly present in the provided document text. Never invent missing fields—return null or empty arrays when absent. Always flag needs_human_review as true if any key permit field is ambiguous or missing.",
    input: `Document filename: ${filename}\n\nDocument text:\n${text.slice(0, 12000)}`,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          document_type: { type: "string" },
          confidence: { type: "number" },
          summary: { type: "string" },
          project_title: { type: "string" },
          applicant_name: { type: "string" },
          applicant_organization: { type: "string" },
          jurisdiction: { type: "string" },
          agency_names: { type: "array", items: { type: "string" } },
          permit_numbers: { type: "array", items: { type: "string" } },
          dates_found: { type: "array", items: { type: "string" } },
          missing_or_unclear: { type: "array", items: { type: "string" } },
          needs_human_review: { type: "boolean" },
        },
        required: [
          "document_type",
          "confidence",
          "summary",
          "agency_names",
          "permit_numbers",
          "dates_found",
          "missing_or_unclear",
          "needs_human_review",
        ],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error("Empty response from Gemini Interactions API.");
  }
  const parsed = JSON.parse(raw) as Partial<AiDocumentAnalysis>;
  return {
    document_type: parsed.document_type ?? "other",
    confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0,
    summary: parsed.summary ?? "",
    project_title: parsed.project_title || null,
    applicant_name: parsed.applicant_name || null,
    applicant_organization: parsed.applicant_organization || null,
    jurisdiction: parsed.jurisdiction || null,
    agency_names: parsed.agency_names ?? [],
    permit_numbers: parsed.permit_numbers ?? [],
    dates_found: parsed.dates_found ?? [],
    missing_or_unclear: parsed.missing_or_unclear ?? [],
    needs_human_review: parsed.needs_human_review ?? true,
    advisory_notice:
      "AI-extracted fields are advisory and must be reviewed by a qualified person before becoming part of an official record.",
  };
}

export async function validatePacketWithGemini(
  packet: PermitPacket
): Promise<AiValidationAdvisory> {
  const ai = getClient();
  const compact = {
    manifest: {
      title: packet.manifest.title,
      status: packet.manifest.status,
      jurisdiction: packet.manifest.jurisdiction,
      permit_type: packet.manifest.permit_type,
      rule_profile: packet.manifest.rule_profile,
    },
    project: {
      title: packet.project.title,
      description: packet.project.description,
      location_description: packet.project.location_description,
      latitude: packet.project.latitude,
      longitude: packet.project.longitude,
      estimated_value: packet.project.estimated_value,
      lead_agency: packet.project.lead_agency,
    },
    applicants: packet.applicants.map((a) => ({
      name: a.name,
      organization: a.organization,
      role: a.role,
      email: a.email,
    })),
    processes: packet.processes.map((p) => ({
      process_type: p.process_type,
      lead_agency: p.lead_agency,
      status: p.status,
      permit_number: p.permit_number,
    })),
    documents: packet.documents.map((d) => ({
      title: d.title,
      document_type: d.document_type,
      is_scanned: d.is_scanned,
      ocr_status: d.ocr_status,
      has_checksum: Boolean(d.checksum_sha256),
      text_excerpt: d.extracted_text_preview?.slice(0, 600) ?? null,
    })),
    signatures: packet.signatures.map((s) => ({
      signer_name: s.signer_name,
      signer_role: s.signer_role,
      signature_type: s.signature_type,
      verification_status: s.verification_status,
    })),
  };

  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    store: false,
    system_instruction:
      "You are an environmental and building permitting reviewer checking a structured PermitPacket for completeness, cross-document consistency, missing attachments, and readiness. Base findings strictly on the supplied JSON. Do not invent facts or issue legally binding decisions.",
    input: `Audit this PermitPacket:\n${JSON.stringify(compact, null, 2)}`,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          overall_assessment: { type: "string" },
          findings: {
            type: "array",
            items: {
              type: "object",
              properties: {
                severity: { type: "string" },
                code: { type: "string" },
                field: { type: "string" },
                message: { type: "string" },
                suggested_correction: { type: "string" },
                source_reference: { type: "string" },
              },
              required: [
                "severity",
                "code",
                "field",
                "message",
                "suggested_correction",
                "source_reference",
              ],
            },
          },
          needs_human_review: { type: "boolean" },
        },
        required: ["overall_assessment", "findings", "needs_human_review"],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error("Empty response from Gemini Interactions API.");
  }
  const parsed = JSON.parse(raw) as Partial<AiValidationAdvisory>;
  return {
    overall_assessment: parsed.overall_assessment ?? "",
    findings: (parsed.findings ?? []).map((f) => ({
      severity:
        f.severity === "error" || f.severity === "warning" ? f.severity : "info",
      code: f.code ?? "ADVISORY",
      field: f.field ?? "packet",
      message: f.message ?? "",
      suggested_correction: f.suggested_correction ?? "",
      source_reference: f.source_reference ?? "packet",
    })),
    needs_human_review: true,
    advisory_notice:
      "AI recommendations are advisory only and never constitute legally authoritative permit decisions.",
  };
}
