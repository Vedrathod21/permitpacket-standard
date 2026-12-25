/**
 * Deterministic scanned-form parser that bridges paper-oriented OCR/text
 * attachments to structured PermitPacket fields without external LLM calls.
 */

import { SignatureType } from "./models";

export interface ParsedFormFields {
  header: string | null;
  project_title: string | null;
  applicant_name: string | null;
  applicant_organization: string | null;
  address: string | null;
  jurisdiction: string | null;
  description: string | null;
  estimated_value: number | null;
  signature_name: string | null;
  signature_date: string | null;
  signature_type: SignatureType | null;
  matched_fields: string[];
  raw_pairs: { key: string; value: string }[];
}

function parseCurrency(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.]/g, "");
  if (!cleaned) return null;
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function parseScannedFormText(text: string): ParsedFormFields {
  const result: ParsedFormFields = {
    header: null,
    project_title: null,
    applicant_name: null,
    applicant_organization: null,
    address: null,
    jurisdiction: null,
    description: null,
    estimated_value: null,
    signature_name: null,
    signature_date: null,
    signature_type: null,
    matched_fields: [],
    raw_pairs: [],
  };

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length > 0 && !lines[0].includes(":")) {
    result.header = lines[0];
    const countyMatch = lines[0].match(/^([A-Z][A-Za-z\s]+County)\b/i);
    if (countyMatch) {
      result.jurisdiction = countyMatch[1]
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());
      result.matched_fields.push("jurisdiction");
    }
  }

  for (const line of lines) {
    if (/^[=\-_]{3,}$/.test(line) || line.startsWith("(")) continue;

    // Handle combined Signature + Date lines like:
    // "Signature: /s/ Alex Rivera   Date: 2025-12-20"
    const sigDateMatch = line.match(
      /^signature\s*:\s*(.+?)(?:\s{2,}|\s+)date\s*:\s*(.+)$/i
    );
    if (sigDateMatch) {
      const rawSig = sigDateMatch[1].trim();
      const rawDate = sigDateMatch[2].trim();
      const isWet = /\/s\/|wet/i.test(rawSig) || /wet[- ]?sign/i.test(text);
      result.signature_name = rawSig.replace(/^\/s\/\s*/i, "").trim();
      result.signature_date = rawDate;
      result.signature_type = isWet ? SignatureType.WET_SCAN : SignatureType.ELECTRONIC;
      result.matched_fields.push("signature_name", "signature_date");
      result.raw_pairs.push({ key: "Signature", value: rawSig });
      result.raw_pairs.push({ key: "Date", value: rawDate });
      continue;
    }

    const colonIdx = line.indexOf(":");
    if (colonIdx <= 0) continue;

    const key = line.slice(0, colonIdx).trim();
    const value = line.slice(colonIdx + 1).trim();
    if (!value) continue;

    result.raw_pairs.push({ key, value });
    const norm = key.toLowerCase();

    if (norm === "project" || norm === "project title" || norm === "project name") {
      result.project_title = value;
      result.matched_fields.push("project_title");
    } else if (norm === "applicant" || norm === "sponsor" || norm === "applicant name") {
      const commaIdx = value.indexOf(",");
      if (commaIdx > 0) {
        result.applicant_name = value.slice(0, commaIdx).trim();
        result.applicant_organization = value.slice(commaIdx + 1).trim() || null;
        result.matched_fields.push("applicant_name", "applicant_organization");
      } else {
        result.applicant_name = value;
        result.matched_fields.push("applicant_name");
      }
    } else if (norm === "organization" || norm === "company" || norm === "entity") {
      result.applicant_organization = value;
      result.matched_fields.push("applicant_organization");
    } else if (norm === "address" || norm === "location" || norm === "site address") {
      result.address = value;
      result.matched_fields.push("address");
    } else if (norm === "jurisdiction" || norm === "county" || norm === "agency") {
      result.jurisdiction = value;
      result.matched_fields.push("jurisdiction");
    } else if (norm === "description" || norm === "scope" || norm === "project description") {
      result.description = value;
      result.matched_fields.push("description");
    } else if (norm === "valuation" || norm === "estimated value" || norm === "value" || norm === "cost") {
      const parsed = parseCurrency(value);
      if (parsed !== null) {
        result.estimated_value = parsed;
        result.matched_fields.push("estimated_value");
      }
    } else if (norm === "signature" || norm === "signed by" || norm === "signer") {
      const isWet = /\/s\/|wet/i.test(value) || /wet[- ]?sign/i.test(text);
      result.signature_name = value.replace(/^\/s\/\s*/i, "").trim();
      result.signature_type = isWet ? SignatureType.WET_SCAN : SignatureType.ELECTRONIC;
      result.matched_fields.push("signature_name");
    } else if (norm === "date" || norm === "signed date") {
      result.signature_date = value;
      result.matched_fields.push("signature_date");
    }
  }

  result.matched_fields = Array.from(new Set(result.matched_fields));
  return result;
}
