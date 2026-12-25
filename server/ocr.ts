/**
 * Server-side Pluggable OCR Provider Registry:
 * 1. local-text: UTF-8 plain text files
 * 2. local-pdf-stream: Pure-JS embedded PDF text-layer extractor (zlib FlateDecode + Tj/TJ)
 * 3. external-webhook: Optional HTTP OCR endpoint configured via OCR_PROVIDER_URL +
 *    OCR_PROVIDER_API_KEY env vars (with strict SSRF host/scheme validation).
 *
 * Honesty guarantee: Raster-only scanned PDFs/images never receive fabricated text.
 */

import zlib from "node:zlib";
import net from "node:net";
import type { OcrProvider } from "../src/permitpacket/index";

function unescapePdfLiteral(str: string): string {
  return str
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\");
}

function decodePdfHexString(hex: string): string {
  const cleaned = hex.replace(/\s+/g, "");
  if (!cleaned) return "";
  const even = cleaned.length % 2 === 1 ? cleaned + "0" : cleaned;
  const buf = Buffer.from(even, "hex");
  // Handle UTF-16BE BOM (FE FF) if present
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
    let out = "";
    for (let i = 2; i + 1 < buf.length; i += 2) {
      out += String.fromCharCode((buf[i] << 8) | buf[i + 1]);
    }
    return out;
  }
  return buf.toString("latin1");
}

function extractTextOperators(content: string): string[] {
  const chunks: string[] = [];
  // Literal strings inside Tj operators: (text) Tj
  const tjPattern = /\(((?:\\.|[^\\()])*)\)\s*Tj/g;
  let m: RegExpExecArray | null;
  while ((m = tjPattern.exec(content)) !== null) {
    const cleaned = unescapePdfLiteral(m[1]).trim();
    if (cleaned) chunks.push(cleaned);
  }
  // Hex strings inside Tj operators: <506572...> Tj
  const tjHexPattern = /<([0-9A-Fa-f\s]+)>\s*Tj/g;
  while ((m = tjHexPattern.exec(content)) !== null) {
    const cleaned = decodePdfHexString(m[1]).trim();
    if (cleaned) chunks.push(cleaned);
  }
  // Arrays inside TJ operators: [(a) -12 <6263> 0] TJ
  const tjArrayPattern = /\[((?:\\.|[^\]])*)\]\s*TJ/g;
  while ((m = tjArrayPattern.exec(content)) !== null) {
    const inner = m[1];
    const parts: string[] = [];
    const tokenPattern = /\(((?:\\.|[^\\()])*)\)|<([0-9A-Fa-f\s]+)>/g;
    let s: RegExpExecArray | null;
    while ((s = tokenPattern.exec(inner)) !== null) {
      if (s[1] !== undefined) parts.push(unescapePdfLiteral(s[1]));
      else if (s[2] !== undefined) parts.push(decodePdfHexString(s[2]));
    }
    const joined = parts.join("").trim();
    if (joined) chunks.push(joined);
  }
  return chunks;
}

export function extractPdfEmbeddedText(bytes: Uint8Array): string {
  const buf = Buffer.from(bytes);
  const rawLatin = buf.toString("latin1");
  const pieces: string[] = [];

  // Iterate over PDF stream ... endstream blocks (bounded to prevent huge memory use)
  let pos = 0;
  let streamCount = 0;
  const maxStreams = 60;
  const maxOutputChars = 64_000;

  while (streamCount < maxStreams && pos < rawLatin.length) {
    const sIdx = rawLatin.indexOf("stream", pos);
    if (sIdx === -1) break;
    let dataStart = sIdx + 6;
    if (rawLatin[dataStart] === "\r" && rawLatin[dataStart + 1] === "\n") dataStart += 2;
    else if (rawLatin[dataStart] === "\n" || rawLatin[dataStart] === "\r") dataStart += 1;
    else {
      pos = dataStart;
      continue;
    }

    const eIdx = rawLatin.indexOf("endstream", dataStart);
    if (eIdx === -1) break;
    const headerSlice = rawLatin.slice(Math.max(0, sIdx - 300), sIdx);
    const streamSlice = buf.subarray(dataStart, eIdx);
    pos = eIdx + 9;
    streamCount++;

    if (streamSlice.length === 0 || streamSlice.length > 4 * 1024 * 1024) continue;

    let decoded = "";
    if (headerSlice.includes("/FlateDecode")) {
      try {
        decoded = zlib.inflateSync(streamSlice, { maxOutputLength: 2 * 1024 * 1024 }).toString("latin1");
      } catch {
        continue;
      }
    } else if (!headerSlice.includes("/DCTDecode") && !headerSlice.includes("/JPXDecode")) {
      decoded = streamSlice.toString("latin1");
    }

    if (decoded && (decoded.includes("Tj") || decoded.includes("TJ"))) {
      pieces.push(...extractTextOperators(decoded));
    }
    if (pieces.join(" ").length >= maxOutputChars) break;
  }

  return pieces.join(" ").replace(/\s+/g, " ").trim().slice(0, maxOutputChars);
}

function isPrivateOrLocalHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "metadata.google.internal" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }
  const ipVer = net.isIP(hostname);
  if (ipVer === 4) {
    const oct = hostname.split(".").map(Number);
    if (oct[0] === 127 || oct[0] === 10 || oct[0] === 0) return true;
    if (oct[0] === 169 && oct[1] === 254) return true;
    if (oct[0] === 192 && oct[1] === 168) return true;
    if (oct[0] === 172 && oct[1] >= 16 && oct[1] <= 31) return true;
  }
  if (ipVer === 6) {
    if (lower === "::1" || lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd")) {
      return true;
    }
  }
  return false;
}

export const localPdfTextOcrProvider: OcrProvider = {
  name: "local-pdf-stream",
  async extractText(filename, bytes, mimeType) {
    const isPdf = mimeType === "application/pdf" || filename.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      return {
        text: "",
        confidence: 0,
        status: "unsupported",
        notes: "Not a PDF document.",
      };
    }
    const text = extractPdfEmbeddedText(bytes);
    if (text.length >= 16) {
      return {
        text,
        confidence: 0.85,
        status: "completed",
        notes: "Extracted embedded PDF text layer locally (no external OCR service needed).",
      };
    }
    return {
      text: "",
      confidence: 0,
      status: "unsupported",
      notes: "PDF contains no readable embedded text layer (likely a scanned image). Configure OCR_PROVIDER_URL for external OCR or GEMINI_API_KEY for advisory AI review.",
    };
  },
};

export function createExternalWebhookOcrProvider(): OcrProvider {
  const rawUrl = process.env.OCR_PROVIDER_URL?.trim() || "";
  const apiKey = process.env.OCR_PROVIDER_API_KEY?.trim() || "";

  return {
    name: "external-webhook",
    async extractText(filename, bytes, mimeType) {
      if (!rawUrl) {
        return {
          text: "",
          confidence: 0,
          status: "unsupported",
          notes: "OCR_PROVIDER_URL is not configured in server environment.",
        };
      }

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(rawUrl);
      } catch {
        return { text: "", confidence: 0, status: "failed", notes: "OCR_PROVIDER_URL is not a valid URL." };
      }

      if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
        return { text: "", confidence: 0, status: "failed", notes: "OCR_PROVIDER_URL must use https: or http:." };
      }
      if (isPrivateOrLocalHost(parsedUrl.hostname)) {
        return {
          text: "",
          confidence: 0,
          status: "failed",
          notes: "OCR_PROVIDER_URL host is blocked (loopback/private/metadata addresses are not allowed).",
        };
      }

      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;
        const res = await fetch(parsedUrl.toString(), {
          method: "POST",
          headers,
          body: JSON.stringify({
            filename,
            mime_type: mimeType,
            content_base64: Buffer.from(bytes).toString("base64"),
          }),
          signal: AbortSignal.timeout(15_000),
        });
        if (!res.ok) {
          return { text: "", confidence: 0, status: "failed", notes: `External OCR returned HTTP ${res.status}.` };
        }
        const data = (await res.json()) as { text?: unknown; confidence?: unknown };
        const text = typeof data.text === "string" ? data.text : "";
        const confidence = typeof data.confidence === "number" ? Math.max(0, Math.min(1, data.confidence)) : 0.7;
        return {
          text,
          confidence,
          status: text.trim() ? "completed" : "failed",
          notes: text.trim() ? "Text returned by configured external OCR provider." : "Provider returned empty text.",
        };
      } catch (err) {
        return {
          text: "",
          confidence: 0,
          status: "failed",
          notes: `External OCR request failed: ${err instanceof Error ? err.message : "unknown error"}`,
        };
      }
    },
  };
}

export async function runServerOcrPipeline(
  filename: string,
  bytes: Uint8Array,
  mimeType: string
): Promise<{
  provider: string;
  text: string;
  confidence: number;
  status: "completed" | "failed" | "unsupported";
  notes?: string;
}> {
  const lower = filename.toLowerCase();
  const isText = mimeType.startsWith("text/") || /\.(txt|csv|json|geojson)$/.test(lower);
  if (isText) {
    return {
      provider: "local-text",
      text: new TextDecoder("utf-8", { fatal: false }).decode(bytes),
      confidence: 1.0,
      status: "completed",
      notes: "Read UTF-8 text natively.",
    };
  }

  if (mimeType === "application/pdf" || lower.endsWith(".pdf")) {
    const pdfRes = await localPdfTextOcrProvider.extractText(filename, bytes, mimeType);
    if (pdfRes.status === "completed") {
      return { provider: localPdfTextOcrProvider.name, ...pdfRes };
    }
    if (process.env.OCR_PROVIDER_URL?.trim()) {
      const ext = createExternalWebhookOcrProvider();
      const extRes = await ext.extractText(filename, bytes, mimeType);
      return { provider: ext.name, ...extRes };
    }
    return { provider: localPdfTextOcrProvider.name, ...pdfRes };
  }

  if (process.env.OCR_PROVIDER_URL?.trim()) {
    const ext = createExternalWebhookOcrProvider();
    const extRes = await ext.extractText(filename, bytes, mimeType);
    return { provider: ext.name, ...extRes };
  }

  return {
    provider: "none",
    text: "",
    confidence: 0,
    status: "unsupported",
    notes: "Image/binary scans require OCR_PROVIDER_URL (external OCR) or GEMINI_API_KEY (advisory AI analysis).",
  };
}

export function getOcrProviderStatus() {
  return {
    local_text: true,
    local_pdf_stream: true,
    external_webhook_configured: Boolean(process.env.OCR_PROVIDER_URL?.trim()),
  };
}
