const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
        Header, Footer, AlignmentType, HeadingLevel, BorderStyle, WidthType,
        ShadingType, PageNumber, LevelFormat } = require('docx');
const fs = require('fs');
const path = require('path');

const GOLD = "C8A96B";
const NAVY = "080F1D";
const BLACK = "030509";
const IVORY = "F4F3EF";
const SILVER = "D9E0E8";
const PLATINUM = "AAB7C8";
const BLUE = "315D91";

const thinBorder = { style: BorderStyle.SINGLE, size: 4, color: PLATINUM };
const borders = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };
const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };

function heading(text, level = HeadingLevel.HEADING_1) {
  return new Paragraph({
    heading: level,
    spacing: { before: 360, after: 160 },
    children: [new TextRun({ text, font: "Cormorant Garamond", bold: true, color: NAVY })],
  });
}

function body(text) {
  return new Paragraph({
    spacing: { after: 160 },
    children: [new TextRun({ text, font: "Manrope", size: 22, color: "222222" })],
  });
}

function bullet(text) {
  return new Paragraph({
    spacing: { after: 80 },
    indent: { left: 360 },
    children: [
      new TextRun({ text: "•  ", font: "Manrope", size: 22, color: GOLD }),
      new TextRun({ text, font: "Manrope", size: 22, color: "222222" }),
    ],
  });
}

function label(text) {
  return new Paragraph({
    spacing: { before: 200, after: 60 },
    children: [new TextRun({ text, font: "IBM Plex Mono", size: 18, color: BLUE, bold: true })],
  });
}

function mono(text) {
  return new Paragraph({
    spacing: { after: 80 },
    children: [new TextRun({ text, font: "IBM Plex Mono", size: 18, color: "333333" })],
  });
}

function cell(text, opts = {}) {
  return new TableCell({
    borders,
    width: { size: opts.width || 2400, type: WidthType.DXA },
    shading: opts.shading ? { type: ShadingType.CLEAR, fill: opts.shading } : undefined,
    children: [new Paragraph({
      children: [new TextRun({
        text,
        font: opts.mono ? "IBM Plex Mono" : "Manrope",
        size: opts.size || 18,
        bold: !!opts.bold,
        color: opts.color || "222222",
      })],
    })],
  });
}

const doc = new Document({
  styles: {
    default: { document: { styles: [{ id: "Normal", run: { font: "Manrope", size: 22 } }] } },
  },
  numbering: {
    config: [{
      reference: "main-list",
      levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 420, hanging: 240 } } } }],
    }],
  },
  sections: [{
    properties: {
      page: {
        margin: { top: 720, bottom: 720, left: 720, right: 720 },
      },
    },
    headers: {
      default: new Header({
        children: [new Paragraph({
          children: [
            new TextRun({ text: "CLOUD DYNASTY  ·  PERMITPACKET STANDARD", font: "IBM Plex Mono", size: 16, color: PLATINUM }),
          ],
        })],
      }),
    },
    footers: {
      default: new Footer({
        children: [new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({ text: "Beyond Boundaries. Beyond Time.  ·  Page ", font: "Manrope", size: 16, color: PLATINUM }),
            new TextRun({ children: [PageNumber.CURRENT], font: "Manrope", size: 16, color: PLATINUM }),
          ],
        })],
      }),
    },
    children: [
      // COVER
      new Paragraph({ spacing: { before: 1200 }, children: [] }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: "CLOUD DYNASTY", font: "Cormorant Garamond", size: 56, bold: true, color: NAVY })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
        children: [new TextRun({ text: "Beyond Boundaries. Beyond Time.", font: "Instrument Serif", size: 24, italics: true, color: GOLD })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 600 },
        children: [new TextRun({ text: "PERMITPACKET STANDARD", font: "Cormorant Garamond", size: 40, bold: true, color: BLACK })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 400 },
        children: [new TextRun({ text: "Version 1.0.0  ·  Structured Permit Application Packet Layer", font: "Manrope", size: 22, color: "555555" })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 400 },
        children: [new TextRun({ text: "Bridging Scanned Attachments → Machine-Readable Data", font: "Manrope", size: 20, color: BLUE })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 200 },
        children: [new TextRun({ text: "Aligned with CEQ NEPA & Permitting Data and Technology Standard (v1.2)", font: "Manrope", size: 18, color: "666666" })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 800 },
        children: [new TextRun({ text: "Technical Specification · Architecture · Implementation · Verification", font: "IBM Plex Mono", size: 18, color: PLATINUM })],
      }),

      // 1. EXECUTIVE SUMMARY
      heading("1. Executive Summary"),
      body("PERMITPACKET STANDARD is a practical packet-layer specification and open-source reference implementation that transforms traditional, paper-oriented permit application packages into structured, machine-readable artifacts while still carrying the original scanned documents that agencies require."),
      body("It addresses a persistent operational gap: federal and state direction calls for elimination of paper and adoption of data standards, yet day-to-day permitting still depends on PDFs, scans, wet signatures, and inconsistent forms. PERMITPACKET STANDARD provides the container and data model that bridges both worlds."),
      body("The reference implementation is a pure-Python library (Pydantic models, builder, validator, serializer, extractor) that produces both JSON and portable ZIP containers. All unit tests pass. A complete demonstration packet is included."),

      // 2. PROBLEM & EVIDENCE
      heading("2. Problem Statement & Evidence"),
      body("Permitting workflows—especially environmental and infrastructure—continue to suffer from:"),
      bullet("Paper-oriented application packets and inconsistent forms"),
      bullet("Non-standard data that cannot be machine-reviewed at scale"),
      bullet("Review delay, rework, and limited interoperability across agencies"),
      body("Public policy signals confirm the need for change. The Council on Environmental Quality (CEQ) has issued the NEPA and Permitting Data and Technology Standard (v1.2, August 2025) as part of the Permitting Technology Action Plan. The standard defines common entities (Project, Process, Documents, GIS Data, etc.) to enable interoperability. Agencies are directed to implement data standards and reduce reliance on paper."),
      body("PERMITPACKET STANDARD does not replace the CEQ model; it supplies the missing practical packet layer that can carry both the structured data and the original scanned evidence in one portable artifact."),

      // 3. DESIGN PRINCIPLES (Cloud Dynasty)
      heading("3. Design Principles — Cloud Dynasty Architecture"),
      body("The standard and its reference implementation are branded and designed under Cloud Dynasty principles:"),
      bullet("Eternal — Timeless structure that does not depend on transient trends"),
      bullet("Celestial — Clear hierarchy, depth, and infinite extensibility"),
      bullet("Sovereign — Authoritative identity and controlled extensibility"),
      bullet("Intelligent — Precision, simplicity, and machine-actionable clarity"),
      body("Signature palette: Infinite Black (#030509), Midnight Navy (#080F1D), Cloud Silver (#D9E0E8), Dynasty Gold (#C8A96B), Cosmic Blue (#315D91). Typography: Cormorant Garamond, Instrument Serif, Manrope, IBM Plex Mono."),

      // 4. ARCHITECTURE
      heading("4. Architecture"),
      body("A PermitPacket is a self-contained application package consisting of:"),
      bullet("manifest.json — full structured data (Pydantic models serialized)"),
      bullet("ceq_view.json — projection aligned with CEQ Project / Process / Document entities"),
      bullet("attachments/ — original scanned PDFs, images, and supporting files"),
      bullet("README.txt — human orientation"),
      body("Core entities:"),
      bullet("PacketManifest — identity, status, jurisdiction, provenance"),
      bullet("Project — title, description, location, lead agency, sponsor (CEQ Entity 1)"),
      bullet("Process — process type, family, agency, status (CEQ Entity 2)"),
      bullet("DocumentRef — type, title, checksum, OCR status, keywords"),
      bullet("Attachment — physical file linkage and metadata"),
      bullet("SignatureBlock — electronic, wet-scan, digital-certificate, notarized-scan"),
      bullet("Applicant — applicant / agent / owner roles"),

      heading("5. Core Capabilities", HeadingLevel.HEADING_2),
      bullet("Fluent PacketBuilder for construction"),
      bullet("Structural and business-rule validation (PacketValidator)"),
      bullet("Round-trip serialization to JSON and .ppk.zip"),
      bullet("CEQ-compatible export view"),
      bullet("Attachment metadata extraction (extensible to real OCR)"),
      bullet("Support for both electronic and wet-scan signature reality"),

      // 6. DATA MODEL SUMMARY
      heading("6. Data Model Summary"),
      new Table({
        width: { size: 10080, type: WidthType.DXA },
        columnWidths: [2400, 3600, 4080],
        rows: [
          new TableRow({ children: [
            cell("Entity", { bold: true, shading: SILVER, width: 2400 }),
            cell("Key Properties", { bold: true, shading: SILVER, width: 3600 }),
            cell("CEQ Alignment", { bold: true, shading: SILVER, width: 4080 }),
          ]}),
          new TableRow({ children: [
            cell("Project", { width: 2400 }),
            cell("id, title, description, lat/lon, lead_agency, sponsor", { width: 3600 }),
            cell("Entity 1: Project", { width: 4080 }),
          ]}),
          new TableRow({ children: [
            cell("Process", { width: 2400 }),
            cell("id, process_type, process_family, status, agency", { width: 3600 }),
            cell("Entity 2: Process", { width: 4080 }),
          ]}),
          new TableRow({ children: [
            cell("DocumentRef", { width: 2400 }),
            cell("id, document_type, title, checksum, ocr_status", { width: 3600 }),
            cell("Entity 3: Documents", { width: 4080 }),
          ]}),
          new TableRow({ children: [
            cell("PacketManifest", { width: 2400 }),
            cell("packet_id, status, jurisdiction, provenance", { width: 3600 }),
            cell("Packet envelope + provenance", { width: 4080 }),
          ]}),
          new TableRow({ children: [
            cell("SignatureBlock", { width: 2400 }),
            cell("signer, role, type (electronic / wet_scan / …)", { width: 3600 }),
            cell("Practical signature reality", { width: 4080 }),
          ]}),
        ],
      }),

      // 7. IMPLEMENTATION
      heading("7. Implementation Status"),
      body("Reference implementation (Python 3.10+):"),
      bullet("src/permitpacket/models.py — Pydantic v2 models"),
      bullet("src/permitpacket/builder.py — fluent PacketBuilder"),
      bullet("src/permitpacket/validator.py — structural & business rules"),
      bullet("src/permitpacket/serializer.py — JSON + ZIP container"),
      bullet("src/permitpacket/extractor.py — attachment metadata / OCR hook"),
      body("Verification: 7/7 unit tests passed. Demo packet generated successfully (JSON + .ppk.zip)."),

      // 8. USAGE
      heading("8. Minimal Usage Example"),
      mono("from permitpacket import PacketBuilder, DocumentType, serialize_packet"),
      mono(""),
      mono("packet = ("),
      mono("    PacketBuilder(\"My Permit Application\")"),
      mono("    .with_jurisdiction(\"Example County\")"),
      mono("    .with_project(title=\"Example\", description=\"…\", latitude=34.05, longitude=-118.24)"),
      mono("    .add_applicant(name=\"Alex Rivera\", organization=\"Example LLC\")"),
      mono("    .add_process(process_type=\"building_permit\")"),
      mono("    .add_document(title=\"Application Form\", document_type=DocumentType.APPLICATION_FORM, is_scanned=True)"),
      mono("    .build()"),
      mono(")"),
      mono("serialize_packet(packet, \"my_packet.json\")"),

      // 9. LIBRARY UTILIZATION (Infinity Dynasty style)
      heading("9. Library Utilization Register (Aero Nexus Alignment)"),
      body("Selected operations and processes from the Master / Advanced Master Libraries:"),
      bullet("O01 Discover / O03 Analyze / O04 Architect / O05 Design / O08 Build / O09 Evaluate / O10 Document"),
      bullet("O13 Govern / O14 Protect / O16 Manage Data / O20 Decide / O21 Execute"),
      bullet("P01 Problem Intelligence / P03 System Architecture / P09 Prototyping / P10 Evaluation / P11 Production Handoff"),
      bullet("Advanced: Intent Engineering, Knowledge Synthesis, Self-Verification concepts applied to packet design"),
      body("Combinations used: Intelligent Product Prototyping, Integrated AI SaaS Architecture patterns (adapted to standards packaging), Data Intelligence Fabric concepts for structured + attachment coexistence."),

      // 10. LIMITATIONS & ROADMAP
      heading("10. Limitations & Roadmap"),
      bullet("OCR is intentionally a clean extension point; full Tesseract / cloud vision backends are left to implementers."),
      bullet("CEQ schema is projected rather than a full isomorphic mapping of every CEQ property."),
      bullet("No production identity / digital-signature cryptography is bundled (use platform or agency PKI)."),
      bullet("Future: JSON Schema export, OpenAPI surface, GIS attachment support, multi-agency packet exchange protocol."),

      // 11. DELIVERABLES
      heading("11. Deliverables Included"),
      bullet("Source code (src/permitpacket/) — models, builder, validator, serializer, extractor"),
      bullet("Unit tests (tests/) — 7 passing tests"),
      bullet("Demo script + generated packet (demo/output/)"),
      bullet("This specification document (DOCX)"),
      bullet("Portable project archive (ZIP)"),

      // FINAL
      heading("12. Closing Declaration"),
      body("PERMITPACKET STANDARD is offered as a practical, standards-aligned packet layer that respects the reality of scanned evidence while enabling the machine-readable future required by modern permitting policy. It is designed, built, tested, and documented under Cloud Dynasty principles."),
      new Paragraph({
        spacing: { before: 400 },
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: "CLOUD DYNASTY", font: "Cormorant Garamond", size: 28, bold: true, color: NAVY })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: "Beyond Boundaries. Beyond Time.", font: "Instrument Serif", size: 20, italics: true, color: GOLD })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 200 },
        children: [new TextRun({ text: "Built on Vision. United by Purpose. Defined by Infinity.", font: "Manrope", size: 18, color: "555555" })],
      }),
    ],
  }],
});

Packer.toBuffer(doc).then(buffer => {
  const out = path.join(__dirname, "PERMITPACKET_STANDARD_CloudDynasty_v1.docx");
  fs.writeFileSync(out, buffer);
  console.log("Wrote", out);
});
