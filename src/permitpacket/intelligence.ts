/**
 * Deterministic Document Intelligence Engine & pluggable OCR provider interface.
 * Never fabricates extracted values — reports confidence, source references,
 * and human-review flags transparently.
 */

import { DocumentType, type PermitPacket } from "./models";
import { parseScannedFormText, type ParsedFormFields } from "./parser";

export interface OcrProvider {
  readonly name: string;
  extractText(filename: string, bytes: Uint8Array, mimeType: string): Promise<{
    text: string;
    confidence: number;
    status: "completed" | "failed" | "unsupported";
    notes?: string;
  }>;
}

/**
 * Built-in local text OCR provider (supports UTF-8 plain text files natively;
 * binary PDFs/images return "unsupported" unless a real OCR backend or Gemini
 * server-side document analysis is configured).
 */
export const localTextOcrProvider: OcrProvider = {
  name: "local-text",
  async extractText(filename, bytes, mimeType) {
    const isText = mimeType.startsWith("text/") || filename.toLowerCase().endsWith(".txt");
    if (!isText) {
      return {
        text: "",
        confidence: 0,
        status: "unsupported",
        notes: "Binary scan requires an external OCR provider (e.g. Tesseract/Vision) or AI document analysis.",
      };
    }
    const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    return { text, confidence: 1.0, status: "completed" };
  },
};

export interface DocumentIntelligenceReport {
  document_type: DocumentType;
  classification_confidence: number;
  classification_signals: string[];
  permit_numbers: string[];
  agencies: string[];
  dates: string[];
  quality_score: number; // 0..100 rule-based readability/completeness score
  quality_notes: string[];
  needs_human_review: boolean;
  parsed_form: ParsedFormFields;
  source_reference: string;
}

const CLASSIFICATION_RULES: { type: DocumentType; keywords: string[] }[] = [
  { type: DocumentType.APPLICATION_FORM, keywords: ["application form", "permit application", "applicant", "valuation", "signature"] },
  { type: DocumentType.SITE_PLAN, keywords: ["site plan", "setback", "property line", "array layout", "parcel", "drainage"] },
  { type: DocumentType.DRAWINGS, keywords: ["single-line", "elevation", "drawing", "schematic", "blueprint", "diagram", "sld"] },
  { type: DocumentType.ENVIRONMENTAL_ASSESSMENT, keywords: ["environmental assessment", "nepa", "mitigation", "wetland", "habitat", "fonSI".toLowerCase()] },
  { type: DocumentType.EIS, keywords: ["environmental impact statement", "eis", "record of decision"] },
  { type: DocumentType.CATEGORICAL_EXCLUSION, keywords: ["categorical exclusion", "cat-ex", "catex"] },
  { type: DocumentType.TECHNICAL_REPORT, keywords: ["assessment", "technical report", "biological resources", "geotechnical", "study"] },
  { type: DocumentType.OWNERSHIP_PROOF, keywords: ["deed", "title", "ownership", "lease agreement", "assessor"] },
  { type: DocumentType.INSURANCE, keywords: ["certificate of insurance", "policy number", "liability", "coverage", "insurer"] },
  { type: DocumentType.LICENSE, keywords: ["contractor license", "license number", "pe license", "registration"] },
  { type: DocumentType.AFFIDAVIT, keywords: ["affidavit", "notary", "sworn", "attestation", "under penalty of perjury"] },
  { type: DocumentType.CALCULATION, keywords: ["structural calculation", "load calc", "engineering calculation", "kw", "mw"] },
];

export function classifyDocument(filename: string, text: string): {
  type: DocumentType;
  confidence: number;
  signals: string[];
} {
  const haystack = `${filename} ${text}`.toLowerCase();
  let bestType = DocumentType.OTHER;
  let bestSignals: string[] = [];

  for (const rule of CLASSIFICATION_RULES) {
    const matched = rule.keywords.filter((kw) => haystack.includes(kw));
    if (matched.length > bestSignals.length) {
      bestType = rule.type;
      bestSignals = matched;
    }
  }

  if (bestSignals.length === 0) {
    const lower = filename.toLowerCase();
    if (lower.endsWith(".png") || lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
      return { type: DocumentType.PHOTO, confidence: 0.45, signals: ["image file extension"] };
    }
    return { type: DocumentType.OTHER, confidence: 0.2, signals: [] };
  }

  // Transparent rule-based confidence scaled cleanly between 0.45 and 0.92
  const confidence = Math.min(0.92, Number((0.4 + bestSignals.length * 0.13).toFixed(2)));
  return { type: bestType, confidence, signals: bestSignals };
}

export function extractPermitNumbers(text: string): string[] {
  const pattern = /\b(?:PERMIT|PMT|APP|CASE|FILE|BP|EP|EA|CEQ)[\s#:_-]*([A-Z0-9]{2,6}[-/]?[0-9]{3,8})\b/gi;
  const found = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    found.add(match[0].replace(/\s+/g, " ").trim());
  }
  return Array.from(found).slice(0, 10);
}

export function extractDates(text: string): string[] {
  const found = new Set<string>();
  const iso = /\b(20\d{2}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]))\b/g;
  const us = /\b((?:0?[1-9]|1[0-2])\/(?:0?[1-9]|[12]\d|3[01])\/20\d{2})\b/g;
  let m: RegExpExecArray | null;
  while ((m = iso.exec(text)) !== null) found.add(m[1]);
  while ((m = us.exec(text)) !== null) found.add(m[1]);
  return Array.from(found).slice(0, 12);
}

export function extractAgencies(text: string): string[] {
  const lines = text.split(/\r?\n/);
  const found = new Set<string>();
  const agencyRegex = /\b([A-Z][A-Za-z& ]{2,45}(?:Department|Division|Commission|Agency|Authority|Board|County|Bureau|Administration))\b/g;
  for (const line of lines) {
    let m: RegExpExecArray | null;
    while ((m = agencyRegex.exec(line)) !== null) {
      const candidate = m[1].trim();
      if (candidate.length >= 6 && candidate.length <= 64) {
        found.add(candidate);
      }
    }
  }
  return Array.from(found).slice(0, 10);
}

export function analyzeDocumentDeterministic(
  filename: string,
  text: string
): DocumentIntelligenceReport {
  const classification = classifyDocument(filename, text);
  const parsedForm = parseScannedFormText(text);
  const permitNumbers = extractPermitNumbers(text);
  const dates = extractDates(text);
  const agencies = extractAgencies(text);

  const qualityNotes: string[] = [];
  let qualityScore = 0;

  const trimmed = text.trim();
  if (trimmed.length >= 120) {
    qualityScore += 35;
  } else if (trimmed.length >= 30) {
    qualityScore += 20;
    qualityNotes.push("Short text content; confirm OCR captured all pages.");
  } else {
    qualityNotes.push("Very little readable text available.");
  }

  if (parsedForm.matched_fields.length >= 4) {
    qualityScore += 35;
  } else if (parsedForm.matched_fields.length >= 1) {
    qualityScore += 20;
    qualityNotes.push("Only partial structured fields detected.");
  } else {
    qualityNotes.push("No standard key:value form fields detected.");
  }

  if (dates.length > 0) qualityScore += 15;
  else qualityNotes.push("No date values recognized.");

  if (classification.confidence >= 0.65) qualityScore += 15;
  else qualityNotes.push("Low classification confidence; verify document type manually.");

  const needsHumanReview =
    qualityScore < 75 || classification.confidence < 0.7 || parsedForm.matched_fields.length < 2;

  return {
    document_type: classification.type,
    classification_confidence: classification.confidence,
    classification_signals: classification.signals,
    permit_numbers: permitNumbers,
    agencies,
    dates,
    quality_score: Math.min(100, qualityScore),
    quality_notes: qualityNotes,
    needs_human_review: needsHumanReview,
    parsed_form: parsedForm,
    source_reference: filename,
  };
}

export interface DuplicateGroup {
  checksum_sha256: string;
  document_ids: string[];
  titles: string[];
}

export function detectDuplicateDocuments(packet: PermitPacket): DuplicateGroup[] {
  const byHash = new Map<string, { ids: string[]; titles: string[] }>();
  for (const doc of packet.documents ?? []) {
    if (!doc.checksum_sha256) continue;
    const entry = byHash.get(doc.checksum_sha256) ?? { ids: [], titles: [] };
    entry.ids.push(doc.id);
    entry.titles.push(doc.title);
    byHash.set(doc.checksum_sha256, entry);
  }
  const duplicates: DuplicateGroup[] = [];
  for (const [checksum_sha256, entry] of byHash.entries()) {
    if (entry.ids.length > 1) {
      duplicates.push({
        checksum_sha256,
        document_ids: entry.ids,
        titles: entry.titles,
      });
    }
  }
  return duplicates;
}
