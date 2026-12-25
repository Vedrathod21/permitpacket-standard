/**
 * AttachmentExtractor – lightweight bridge from scanned files to structured hints.
 * (Real OCR would use Tesseract / cloud vision; this provides a clean extensible interface.)
 */

import type { DocumentRef } from "./models";

export interface ExtractedFileInfo {
  filename: string;
  size_bytes: number;
  sha256: string;
  suffix: string;
  is_pdf: boolean;
  is_image: boolean;
  page_estimate: number | null;
  text_preview: string | null;
  ocr_status: string;
}

const IMAGE_SUFFIXES = new Set([".png", ".jpg", ".jpeg", ".tif", ".tiff"]);

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", copy);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let pos = 0;
  while (true) {
    const idx = haystack.indexOf(needle, pos);
    if (idx === -1) break;
    count++;
    pos = idx + needle.length;
  }
  return count;
}

export class AttachmentExtractor {
  public readonly ocrBackend: string | null;

  constructor(ocrBackend: string | null = null) {
    this.ocrBackend = ocrBackend;
  }

  async inspectBytes(filename: string, bytes: Uint8Array): Promise<ExtractedFileInfo> {
    const dot = filename.lastIndexOf(".");
    const suffix = dot >= 0 ? filename.slice(dot).toLowerCase() : "";
    const sha256 = await sha256Hex(bytes);

    const info: ExtractedFileInfo = {
      filename,
      size_bytes: bytes.byteLength,
      sha256,
      suffix,
      is_pdf: suffix === ".pdf",
      is_image: IMAGE_SUFFIXES.has(suffix),
      page_estimate: null,
      text_preview: null,
      ocr_status: "not_attempted",
    };

    // Minimal PDF page count heuristic (no heavy deps)
    if (info.is_pdf) {
      try {
        const text = new TextDecoder("latin1").decode(bytes);
        const pages = countOccurrences(text, "/Type /Page") - countOccurrences(text, "/Type /Pages");
        info.page_estimate = pages > 0 ? pages : 1;
      } catch {
        info.page_estimate = 1;
      }
    }

    // Placeholder text extraction for demo / pure-text files
    if (suffix === ".txt") {
      try {
        const preview = new TextDecoder("utf-8", { fatal: false }).decode(bytes).slice(0, 500);
        info.text_preview = preview;
        info.ocr_status = "completed";
      } catch {
        // leave default
      }
    }

    return info;
  }

  async enrichDocumentRef(
    doc: DocumentRef,
    filename: string,
    bytes: Uint8Array
  ): Promise<DocumentRef> {
    const info = await this.inspectBytes(filename, bytes);
    doc.file_name = info.filename;
    doc.checksum_sha256 = info.sha256;
    doc.page_count = info.page_estimate;
    doc.ocr_status = info.ocr_status;
    if (info.text_preview) {
      doc.extracted_text_preview = info.text_preview;
    }
    return doc;
  }
}
