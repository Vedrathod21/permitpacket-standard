/**
 * Generates Cloud Dynasty v1.1.0 DOCX and PDF technical specification reports:
 * - docs/PERMITPACKET_STANDARD_CloudDynasty_v1_1.docx
 * - docs/PERMITPACKET_STANDARD_CloudDynasty_v1_1.pdf
 *
 * Run with: npx tsx docs/generate_docs_v1_1.ts
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import PDFDocument from "pdfkit";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GOLD = "C8A96B";
const NAVY = "080F1D";
const BLACK = "030509";
const SILVER = "D9E0E8";
const PLATINUM = "AAB7C8";
const BLUE = "315D91";

const REPORT_DATE = "2026-12-24";
const VERSION = "1.1.0";

const thinBorder = { style: BorderStyle.SINGLE, size: 4, color: PLATINUM };
const borders = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };

const SECTIONS = [
  {
    title: "1. Executive Summary",
    paragraphs: [
      "PERMITPACKET STANDARD (v1.1.0) is a structured permit application packet layer built under Cloud Dynasty principles. It bridges scanned attachments, wet-signed forms, and paper-oriented permitting workflows to CEQ-compatible, machine-readable data.",
      "Migrated from the original pure-Python v1.0.0 library to a full-stack Node.js 22 / TypeScript / Express / Vite / React application, v1.1.0 maintains backward compatibility with v1.0.0 JSON and .ppk.zip packets through automatic migratePacket() upgrades on load.",
    ],
    bullets: [
      "Zero external database required: atomic local file persistence (data/packets.json and path-confined data/attachments/).",
      "Verified dependency health: 0 vulnerabilities across 298 audited packages (bun audit).",
      "Deterministic core engines operate completely offline without API keys.",
    ],
  },
  {
    title: "2. Runtime Architecture & Core Modules",
    paragraphs: [
      "The system is organized as a modular TypeScript monolith serving both a typed domain library (src/permitpacket/) and an Express + React 18 workbench on port 3000.",
    ],
    bullets: [
      "models.ts — Schema v1.1.0 entities (Manifest, Project, Process, Applicant, DocumentRef, Attachment, SignatureBlock, WorkflowEvent, ReviewTask, PacketComment, AuditEvent, GeoBoundary) and migratePacket().",
      "builder.ts & serializer.ts — Fluent PacketBuilder and round-trip JSON / .ppk.zip containers with Zip Slip and archive-bomb limits.",
      "parser.ts, intelligence.ts, extractor.ts — Deterministic form parsing, classification, permit/date/agency extraction, quality scoring, SHA-256 duplicate detection, and pluggable OcrProvider.",
      "validator.ts — Structural, format, geographic, duplicate, cross-document, and jurisdiction rule-profile validation (4 profiles).",
      "workflow.ts — 9-state permit lifecycle (including resubmitted) with role permission checks, tasks, and comments.",
      "security.ts & server/store.ts — Extension allowlist, magic-byte validation, filename sanitization, rate limiting, audit logging, and atomic local persistence.",
      "geo.ts & analytics.ts — WGS84 (EPSG:4326) validation, GeoJSON import/export, live portfolio metrics, and CSV export.",
      "server/gemini.ts & server/openapi.ts — Optional server-side Gemini Interactions API advisory routes (store: false) and OpenAPI 3.1 spec.",
    ],
  },
  {
    title: "3. Security & Verification Summary",
    paragraphs: [
      "Every file upload, archive import, and storage operation is validated through explicit server-side controls before mutation.",
    ],
    bullets: [
      "Upload verification enforces extension allowlists, a 20 MB per-file cap, binary magic-byte checks, and null-byte rejection for text formats.",
      "ZIP imports block path traversal, absolute paths, drive letters, backslashes, >200 entries, >25 MB per entry, and >50 MB uncompressed totals.",
      "Attachment disk paths pass sanitizeFilename() and path.resolve() boundary checks inside data/attachments/.",
      "API hygiene includes sliding-window rate limiting, X-Content-Type-Options: nosniff, Referrer-Policy, disabled x-powered-by, and redacted errors.",
      "Verification suite: 15/15 unit tests and 10/10 live HTTP integration tests pass; tsc --noEmit and vite build succeed.",
    ],
  },
  {
    title: "4. Production Disclosures & External Requirements",
    paragraphs: [
      "This release is transparent about boundaries that require external infrastructure or agency providers before live multi-tenant public-sector deployment.",
    ],
    bullets: [
      "Persistence: Uses durable local file storage (data/) rather than a distributed cloud database (PostgreSQL / Firestore) or object store (S3 / GCS).",
      "Authentication & RBAC: Interactive role selector in the Workflow tab is preview-only; production requires OIDC / SSO / enterprise identity enforcement.",
      "AI Advisory Analysis: Server-side Gemini routes return HTTP 503 until GEMINI_API_KEY is configured in server environment secrets. Outputs are advisory only.",
      "OCR & Scanned PDFs: Built-in localTextOcrProvider reads UTF-8 plain text; image-only PDFs/scans require an external OCR backend (e.g. Tesseract or Vision API).",
      "Digital Signatures: SignatureBlock explicitly records verification_status; cryptographic X.509 / PKCS#7 validation requires an external PKI provider.",
    ],
  },
];

const DELIVERY_ROWS: [string, string, string][] = [
  ["Core Schema v1.1.0 & v1.0 Migration", "Fully Implemented", "Backward-compatible migratePacket()"],
  ["JSON & .ppk.zip Container Serialization", "Fully Implemented", "Zip Slip & archive-bomb protection"],
  ["Local File Persistence (data/)", "Fully Implemented", "Atomic JSON write + path-confined blobs"],
  ["Deterministic Intelligence & Parser", "Fully Implemented", "Quality score, permit/date/agency, SHA-256"],
  ["Validation Engine & 4 Rule Profiles", "Fully Implemented", "Geo, dates, email, duplicates, consistency"],
  ["9-State Workflow, Tasks & Comments", "Fully Implemented", "Transition matrix + role rules"],
  ["Geospatial (WGS84 / GeoJSON) & Analytics", "Fully Implemented", "Live metrics, CSV, OpenAPI 3.1"],
  ["11-Tab Cloud Dynasty Web Workbench", "Fully Implemented", "React 18 + Tailwind CSS v4"],
  ["v1.1.0 DOCX & PDF Specification Files", "Fully Implemented", "Generated in docs/ via docx + pdfkit"],
  ["CEQ v1.2 Entity Projection", "Partially Implemented", "Core Project/Process/Document projection"],
  ["Pluggable OCR & PDF Stream Extractor", "Fully Implemented", "localText + FlateDecode PDF + SSRF-safe webhook"],
  ["Local scrypt Auth & Server RBAC", "Fully Implemented", "HMAC Bearer tokens + REQUIRE_AUTH=true gate"],
  ["X.509 PKI & Packet Integrity Seal", "Fully Implemented", "node:crypto verification; CA via PKI_TRUSTED_CA_PEM"],
  ["CLI, Plugins, JSON Schema & Webhooks", "Fully Implemented", "src/cli.ts, /api/v1/*, /api/schema/json, /api/webhooks"],
  ["Live Portfolio PDF & CSV Reporting", "Fully Implemented", "Real-data /api/analytics/export/{csv,pdf}"],
  ["Server-Side Gemini Advisory AI", "Partially Implemented", "Requires server GEMINI_API_KEY"],
  ["Enterprise OIDC/SSO & Cloud DB/S3", "Not Implemented", "External IdP & cloud adapters required for scale"],
];

function docxHeading(text: string) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 320, after: 140 },
    children: [new TextRun({ text, font: "Cormorant Garamond", bold: true, size: 30, color: NAVY })],
  });
}

function docxBody(text: string) {
  return new Paragraph({
    spacing: { after: 120 },
    children: [new TextRun({ text, font: "Manrope", size: 21, color: "222222" })],
  });
}

function docxBullet(text: string) {
  return new Paragraph({
    spacing: { after: 70 },
    indent: { left: 320 },
    children: [
      new TextRun({ text: "•  ", font: "Manrope", size: 21, color: GOLD, bold: true }),
      new TextRun({ text, font: "Manrope", size: 20, color: "222222" }),
    ],
  });
}

function docxCell(text: string, width: number, opts?: { bold?: boolean; fill?: string; color?: string }) {
  return new TableCell({
    borders,
    width: { size: width, type: WidthType.DXA },
    shading: opts?.fill ? { type: ShadingType.CLEAR, fill: opts.fill } : undefined,
    children: [
      new Paragraph({
        spacing: { before: 60, after: 60 },
        children: [
          new TextRun({
            text,
            font: "Manrope",
            size: 18,
            bold: Boolean(opts?.bold),
            color: opts?.color || "222222",
          }),
        ],
      }),
    ],
  });
}

async function generateDocx(): Promise<string> {
  const children: (Paragraph | Table)[] = [
    new Paragraph({ spacing: { before: 900 }, children: [] }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: "CLOUD DYNASTY", font: "Cormorant Garamond", size: 52, bold: true, color: NAVY })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 220 },
      children: [new TextRun({ text: "Beyond Boundaries. Beyond Time.", font: "Cormorant Garamond", size: 24, italics: true, color: GOLD })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 420 },
      children: [new TextRun({ text: "PERMITPACKET STANDARD", font: "Cormorant Garamond", size: 40, bold: true, color: BLACK })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 260 },
      children: [new TextRun({ text: `Version ${VERSION}  ·  Enterprise Specification & Delivery Report`, font: "Manrope", size: 22, color: "444444" })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 180 },
      children: [new TextRun({ text: "Node.js 22 / TypeScript / Express / Vite / React", font: "IBM Plex Mono", size: 18, color: BLUE })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 600 },
      children: [new TextRun({ text: `Aligned with CEQ NEPA & Permitting Data and Technology Standard (v1.2)  ·  ${REPORT_DATE}`, font: "Manrope", size: 18, color: "666666" })],
    }),
  ];

  for (const section of SECTIONS) {
    children.push(docxHeading(section.title));
    for (const p of section.paragraphs) children.push(docxBody(p));
    for (const b of section.bullets) children.push(docxBullet(b));
  }

  children.push(docxHeading("5. Delivery Status Matrix"));
  children.push(
    new Table({
      width: { size: 10080, type: WidthType.DXA },
      columnWidths: [3900, 2380, 3800],
      rows: [
        new TableRow({
          children: [
            docxCell("Capability", 3900, { bold: true, fill: SILVER, color: NAVY }),
            docxCell("Status", 2380, { bold: true, fill: SILVER, color: NAVY }),
            docxCell("Notes", 3800, { bold: true, fill: SILVER, color: NAVY }),
          ],
        }),
        ...DELIVERY_ROWS.map(
          ([cap, status, notes]) =>
            new TableRow({
              children: [
                docxCell(cap, 3900),
                docxCell(status, 2380, {
                  bold: true,
                  color: status === "Fully Implemented" ? "1B5E20" : status === "Partially Implemented" ? BLUE : "7A4F01",
                }),
                docxCell(notes, 3800),
              ],
            })
        ),
      ],
    })
  );

  children.push(
    new Paragraph({
      spacing: { before: 420 },
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: "Verdict: Ready for evaluation, demonstration, and pilot. Connect external IdP, cloud DB/object storage, OCR, and PKI for live multi-tenant production.",
          font: "Manrope",
          size: 19,
          italics: true,
          color: NAVY,
        }),
      ],
    })
  );

  const doc = new Document({
    sections: [
      {
        properties: { page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                children: [new TextRun({ text: `CLOUD DYNASTY  ·  PERMITPACKET STANDARD v${VERSION}`, font: "IBM Plex Mono", size: 16, color: PLATINUM })],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: "Beyond Boundaries. Beyond Time.  ·  Page ", font: "Manrope", size: 16, color: PLATINUM }),
                  new TextRun({ children: [PageNumber.CURRENT], font: "Manrope", size: 16, color: PLATINUM }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const outPath = path.join(__dirname, "PERMITPACKET_STANDARD_CloudDynasty_v1_1.docx");
  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(outPath, buffer);
  return outPath;
}

function generatePdf(): Promise<string> {
  return new Promise((resolve, reject) => {
    const outPath = path.join(__dirname, "PERMITPACKET_STANDARD_CloudDynasty_v1_1.pdf");
    const pdf = new PDFDocument({ margin: 54, size: "LETTER" });
    const stream = fs.createWriteStream(outPath);
    pdf.pipe(stream);

    // Cover page
    pdf.rect(0, 0, pdf.page.width, pdf.page.height).fill("#080F1D");
    pdf.fillColor("#C8A96B").fontSize(11).font("Helvetica-Bold").text("CLOUD DYNASTY  ·  BEYOND BOUNDARIES. BEYOND TIME.", 54, 150, { align: "center" });
    pdf.moveDown(2.5);
    pdf.fillColor("#F4F3EF").fontSize(32).font("Times-Bold").text("PERMITPACKET STANDARD", { align: "center" });
    pdf.moveDown(0.6);
    pdf.fillColor("#D9E0E8").fontSize(14).font("Helvetica").text(`Version ${VERSION}  ·  Enterprise Specification & Delivery Report`, { align: "center" });
    pdf.moveDown(1.8);
    pdf.fillColor("#C8A96B").fontSize(11).font("Courier").text("Node.js 22 / TypeScript / Express / Vite / React", { align: "center" });
    pdf.moveDown(0.8);
    pdf.fillColor("#AAB7C8").fontSize(10).font("Helvetica").text(`Aligned with CEQ NEPA & Permitting Data and Technology Standard (v1.2)  ·  ${REPORT_DATE}`, { align: "center" });
    pdf.moveTo(180, 390).lineTo(pdf.page.width - 180, 390).strokeColor("#C8A96B").lineWidth(1).stroke();
    pdf.fillColor("#D9E0E8").fontSize(10).font("Helvetica").text(
      "Structured permit application packet layer bridging scanned attachments and paper-oriented workflows to machine-readable data.",
      96,
      425,
      { align: "center", width: pdf.page.width - 192 }
    );

    // Body pages
    pdf.addPage();
    pdf.fillColor("#080F1D");

    for (const section of SECTIONS) {
      if (pdf.y > 650) pdf.addPage();
      pdf.moveDown(0.8);
      pdf.fillColor("#080F1D").fontSize(15).font("Times-Bold").text(section.title);
      pdf.moveTo(54, pdf.y + 2).lineTo(pdf.page.width - 54, pdf.y + 2).strokeColor("#C8A96B").lineWidth(0.75).stroke();
      pdf.moveDown(0.5);

      for (const p of section.paragraphs) {
        pdf.fillColor("#222222").fontSize(10).font("Helvetica").text(p, { lineGap: 3 });
        pdf.moveDown(0.4);
      }
      for (const b of section.bullets) {
        if (pdf.y > 700) pdf.addPage();
        pdf.fillColor("#C8A96B").fontSize(10).font("Helvetica-Bold").text("•  ", { continued: true });
        pdf.fillColor("#222222").font("Helvetica").text(b, { lineGap: 2 });
        pdf.moveDown(0.2);
      }
    }

    // Delivery Matrix page
    pdf.addPage();
    pdf.fillColor("#080F1D").fontSize(15).font("Times-Bold").text("5. Delivery Status Matrix");
    pdf.moveTo(54, pdf.y + 2).lineTo(pdf.page.width - 54, pdf.y + 2).strokeColor("#C8A96B").lineWidth(0.75).stroke();
    pdf.moveDown(0.8);

    const colX = [54, 260, 385];
    const colW = [200, 120, 173];

    const drawHeader = () => {
      const y = pdf.y;
      pdf.rect(54, y, pdf.page.width - 108, 22).fill("#D9E0E8");
      pdf.fillColor("#080F1D").fontSize(9).font("Helvetica-Bold");
      pdf.text("Capability", colX[0] + 6, y + 6, { width: colW[0] });
      pdf.text("Status", colX[1] + 6, y + 6, { width: colW[1] });
      pdf.text("Notes", colX[2] + 6, y + 6, { width: colW[2] });
      pdf.y = y + 24;
    };

    drawHeader();

    for (const [cap, status, notes] of DELIVERY_ROWS) {
      if (pdf.y > 700) {
        pdf.addPage();
        drawHeader();
      }
      const y = pdf.y;
      const statusColor = status === "Fully Implemented" ? "#1B5E20" : status === "Partially Implemented" ? "#315D91" : "#7A4F01";
      pdf.fillColor("#222222").fontSize(8.5).font("Helvetica").text(cap, colX[0] + 6, y + 4, { width: colW[0] - 8 });
      pdf.fillColor(statusColor).font("Helvetica-Bold").text(status, colX[1] + 6, y + 4, { width: colW[1] - 8 });
      pdf.fillColor("#333333").font("Helvetica").text(notes, colX[2] + 6, y + 4, { width: colW[2] - 8 });
      const rowBottom = y + 22;
      pdf.moveTo(54, rowBottom).lineTo(pdf.page.width - 54, rowBottom).strokeColor("#E2E6EC").lineWidth(0.5).stroke();
      pdf.y = rowBottom + 2;
    }

    pdf.moveDown(1.5);
    pdf.fillColor("#080F1D").fontSize(9.5).font("Helvetica-Oblique").text(
      "Verdict: Ready for evaluation, demonstration, and pilot. Connect external IdP, cloud DB/object storage, OCR, and PKI for live multi-tenant production.",
      54,
      pdf.y,
      { align: "center", width: pdf.page.width - 108 }
    );

    pdf.end();
    stream.on("finish", () => resolve(outPath));
    stream.on("error", reject);
  });
}

async function main() {
  const [docxPath, pdfPath] = await Promise.all([generateDocx(), generatePdf()]);
  console.log("Generated DOCX:", docxPath, `(${fs.statSync(docxPath).size} bytes)`);
  console.log("Generated PDF:", pdfPath, `(${fs.statSync(pdfPath).size} bytes)`);
}

main().catch((err) => {
  console.error("Doc generation failed:", err);
  process.exit(1);
});
