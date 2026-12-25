import assert from "node:assert/strict";
import JSZip from "jszip";
import {
  analyzeDocumentDeterministic,
  applyWorkflowTransition,
  AttachmentExtractor,
  computeAnalytics,
  detectDuplicateDocuments,
  DocumentType,
  exportPacketsCsv,
  isSafeZipEntryPath,
  loadPacketFromJson,
  loadPacketFromZip,
  migratePacket,
  PacketBuilder,
  PacketStatus,
  packetToGeoJson,
  PacketValidator,
  parseGeoJsonImport,
  parseScannedFormText,
  sanitizeFilename,
  SCHEMA_VERSION,
  serializePacketJson,
  serializePacketZip,
  SignatureType,
  toCeqCompatible,
  validateBoundary,
  validateCoordinates,
  verifyFileBuffer,
} from "../src/permitpacket/index";

function makeSamplePacket() {
  return new PacketBuilder(
    "Sample Solar Array Permit Application",
    "Demonstration packet for a 5 MW solar project"
  )
    .withJurisdiction("Example County, CA")
    .withPermitType("building_and_electrical")
    .withStatus(PacketStatus.DRAFT)
    .withProject({
      title: "Sunrise Solar Array Phase 1",
      description:
        "Installation of a 5 MW ground-mounted photovoltaic array with associated electrical infrastructure.",
      project_type: "renewable_energy",
      sector: "energy",
      latitude: 34.0522,
      longitude: -118.2437,
      lead_agency: "Example County Planning Department",
      estimated_value: 12500000,
    })
    .addApplicant({
      name: "Alex Rivera",
      organization: "Sunrise Energy LLC",
      email: "alex@sunrise.example",
      phone: "+1-555-0100",
      role: "applicant",
    })
    .addApplicant({
      name: "Jordan Lee",
      organization: "Lee Engineering",
      email: "jordan@leeeng.example",
      role: "agent",
    })
    .addProcess({
      process_type: "building_permit",
      process_family: "construction",
      lead_agency: "Example County Building Division",
    })
    .addProcess({
      process_type: "NEPA_EA",
      process_family: "environmental",
      lead_agency: "USDA Rural Development",
    })
    .addDocument({
      title: "Permit Application Form",
      document_type: DocumentType.APPLICATION_FORM,
      file_name: "application.pdf",
      is_scanned: true,
    })
    .addDocument({
      title: "Site Plan – Solar Array Layout",
      document_type: DocumentType.SITE_PLAN,
      file_name: "site_plan.pdf",
      is_scanned: false,
      keywords: ["solar", "layout", "setbacks"],
    })
    .addSignature({
      signer_name: "Alex Rivera",
      signer_role: "Applicant / Authorized Representative",
      signature_type: SignatureType.ELECTRONIC,
    })
    .withNote("Demo packet created under Cloud Dynasty PermitPacket Standard v1.0")
    .withCustom("demo_flag", true)
    .build();
}

async function run() {
  const sample = makeSamplePacket();
  const validator = new PacketValidator();
  let passed = 0;

  // 1. Builder
  assert.ok(sample.manifest.title.startsWith("Sample Solar"));
  assert.equal(sample.project.title, "Sunrise Solar Array Phase 1");
  assert.equal(sample.applicants.length, 2);
  assert.equal(sample.processes.length, 2);
  assert.equal(sample.documents.length, 2);
  assert.equal(sample.signatures.length, 1);
  passed++;

  // 2. Validator passes good packet
  const goodRes = validator.validate(sample);
  assert.equal(goodRes.valid, true);
  assert.equal(goodRes.issues.filter((i) => i.level === "error").length, 0);
  assert.ok(goodRes.completeness_pct >= 80);
  passed++;

  // 3. Validator catches missing project title & invalid coords
  const bad = new PacketBuilder("Test", "desc")
    .withProject({ title: "", description: "desc", latitude: 120, longitude: -200 })
    .addApplicant({ name: "Test User", email: "not-an-email" })
    .build();
  const badRes = validator.validate(bad);
  assert.equal(badRes.valid, false);
  assert.ok(badRes.issues.some((i) => i.code === "PROJECT_TITLE"));
  assert.ok(badRes.issues.some((i) => i.code === "INVALID_GEO"));
  assert.ok(badRes.issues.some((i) => i.code === "APPLICANT_EMAIL_FORMAT"));
  passed++;

  // 4. JSON roundtrip + v1.0 -> v1.1 migration
  const jsonText = serializePacketJson(sample);
  const loadedJson = loadPacketFromJson(jsonText);
  assert.equal(loadedJson.manifest.packet_id, sample.manifest.packet_id);
  assert.equal(loadedJson.manifest.schema_version, SCHEMA_VERSION);
  assert.ok(Array.isArray(loadedJson.workflow_history));
  assert.ok(Array.isArray(loadedJson.tasks));
  assert.ok(Array.isArray(loadedJson.audit_log));
  passed++;

  // 5. ZIP roundtrip
  const zipBytes = await serializePacketZip(sample);
  const loadedZip = await loadPacketFromZip(zipBytes);
  assert.equal(loadedZip.packet.manifest.packet_id, sample.manifest.packet_id);
  assert.ok(loadedZip.files.includes("manifest.json"));
  assert.ok(loadedZip.files.includes("ceq_view.json"));
  assert.ok(loadedZip.files.includes("README.txt"));
  passed++;

  // 6. Zip Slip protection
  assert.equal(isSafeZipEntryPath("../evil.txt"), false);
  assert.equal(isSafeZipEntryPath("/etc/passwd"), false);
  assert.equal(isSafeZipEntryPath("attachments\\evil.txt"), false);
  assert.equal(isSafeZipEntryPath("attachments/ok.txt"), true);
  assert.equal(sanitizeFilename("../../secret.pdf"), "secret.pdf");

  const maliciousZip = new JSZip();
  maliciousZip.file("../escape.txt", "boom");
  maliciousZip.file("manifest.json", JSON.stringify(sample));
  const malBuf = await maliciousZip.generateAsync({ type: "uint8array" });
  await assert.rejects(() => loadPacketFromZip(malBuf), /Unsafe archive entry path/);
  passed++;

  // 7. File upload magic-byte verification
  const fakePdf = new TextEncoder().encode("not really a pdf");
  assert.equal(verifyFileBuffer("doc.pdf", fakePdf).allowed, false);
  const realPdf = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<< /Type /Page >>\nendobj");
  assert.equal(verifyFileBuffer("doc.pdf", realPdf).allowed, true);
  assert.equal(verifyFileBuffer("script.exe", realPdf).allowed, false);
  passed++;

  // 8. CEQ compatible export
  const ceq = toCeqCompatible(sample);
  assert.ok("project" in ceq);
  assert.ok("processes" in ceq);
  assert.ok("documents" in ceq);
  assert.ok(ceq.standard.startsWith("PermitPacket"));
  passed++;

  // 9. Extractor basic
  const extractor = new AttachmentExtractor();
  const textBytes = new TextEncoder().encode("This is a sample supporting note for the permit application.");
  const info = await extractor.inspectBytes("notes.txt", textBytes);
  assert.equal(info.filename, "notes.txt");
  assert.ok(info.size_bytes > 0);
  assert.equal(info.sha256.length, 64);
  assert.ok(info.text_preview?.includes("sample supporting note"));
  passed++;

  // 10. Status enum including RESUBMITTED
  assert.equal(PacketStatus.SUBMITTED, "submitted");
  assert.equal(PacketStatus.DRAFT, "draft");
  assert.equal(PacketStatus.RESUBMITTED, "resubmitted");
  passed++;

  // 11. Scanned-form deterministic parser & document intelligence
  const formText = `EXAMPLE COUNTY PERMIT APPLICATION FORM
========================================
Project: Sunrise Solar Array Phase 1
Applicant: Alex Rivera, Sunrise Energy LLC
Address: 100 Solar Way, Example City, CA
Description: 5 MW ground-mounted PV array
Valuation: $12,500,000
Permit Number: BP-2025-00481
Signature: /s/ Alex Rivera   Date: 2025-12-20
(This file simulates a scanned wet-signed form.)`;
  const parsed = parseScannedFormText(formText);
  assert.equal(parsed.jurisdiction, "Example County");
  assert.equal(parsed.project_title, "Sunrise Solar Array Phase 1");
  assert.equal(parsed.applicant_name, "Alex Rivera");
  assert.equal(parsed.estimated_value, 12500000);
  assert.equal(parsed.signature_type, SignatureType.WET_SCAN);

  const intel = analyzeDocumentDeterministic("application_form_scanned.txt", formText);
  assert.equal(intel.document_type, DocumentType.APPLICATION_FORM);
  assert.ok(intel.permit_numbers.includes("BP-2025-00481"));
  assert.ok(intel.dates.includes("2025-12-20"));
  assert.ok(intel.quality_score >= 70);
  passed++;

  // 12. Workflow state machine & RBAC
  const wf = migratePacket(sample);
  const deniedApprove = applyWorkflowTransition(wf, PacketStatus.APPROVED, "Alex", "applicant", "skip");
  assert.equal(deniedApprove.ok, false);
  const submitted = applyWorkflowTransition(wf, PacketStatus.SUBMITTED, "Alex", "applicant", "ready");
  assert.equal(submitted.ok, true);
  assert.equal(wf.manifest.status, PacketStatus.SUBMITTED);
  const deniedReviewerSkip = applyWorkflowTransition(wf, PacketStatus.APPROVED, "M. Patel", "applicant", "no role");
  assert.equal(deniedReviewerSkip.ok, false);
  const underReview = applyWorkflowTransition(wf, PacketStatus.UNDER_REVIEW, "M. Patel", "reviewer", "intake complete");
  assert.equal(underReview.ok, true);
  const approved = applyWorkflowTransition(wf, PacketStatus.APPROVED, "M. Patel", "reviewer", "approved");
  assert.equal(approved.ok, true);
  assert.ok((wf.workflow_history?.length ?? 0) >= 3);
  passed++;

  // 13. Duplicate detection + rule profiles
  const dupPkt = migratePacket(sample);
  dupPkt.documents[0].checksum_sha256 = "abc123";
  dupPkt.documents[1].checksum_sha256 = "abc123";
  assert.equal(detectDuplicateDocuments(dupPkt).length, 1);
  const dupVal = validator.validate(dupPkt, "renewable_energy_solar");
  assert.ok(dupVal.issues.some((i) => i.code === "DUPLICATE_DOCUMENT"));
  assert.ok(dupVal.issues.some((i) => i.code === "MISSING_REQUIRED_DOC"));
  passed++;

  // 14. Geospatial validation & GeoJSON roundtrip
  assert.equal(validateCoordinates(34.0522, -118.2437).valid, true);
  assert.equal(validateCoordinates(95, 0).valid, false);
  const poly = {
    type: "Polygon" as const,
    crs: "EPSG:4326",
    coordinates: [
      [
        [-118.246, 34.05],
        [-118.241, 34.05],
        [-118.241, 34.054],
        [-118.246, 34.054],
        [-118.246, 34.05],
      ],
    ],
  };
  assert.equal(validateBoundary(poly).valid, true);
  const geoPkt = migratePacket(sample);
  geoPkt.project.boundary = poly;
  const fc = packetToGeoJson(geoPkt);
  assert.equal(fc.type, "FeatureCollection");
  assert.equal(fc.features.length, 2);
  const reimported = parseGeoJsonImport(JSON.stringify(fc));
  assert.equal(reimported.latitude, 34.0522);
  assert.ok(reimported.boundary);
  passed++;

  // 15. Analytics & CSV export
  const summary = computeAnalytics([geoPkt, wf]);
  assert.equal(summary.total_packets, 2);
  assert.ok(summary.agency_workload.length >= 1);
  const csv = exportPacketsCsv([geoPkt, wf]);
  assert.ok(csv.startsWith("packet_id,title,status,"));
  assert.ok(csv.includes("Sunrise Solar Array Phase 1"));
  passed++;

  console.log(`PASS: ${passed}/15 PermitPacket Standard enterprise tests passed.`);
}

run().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
