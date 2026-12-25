import assert from "node:assert/strict";
import {
  AttachmentExtractor,
  DocumentType,
  loadPacketFromJson,
  loadPacketFromZip,
  PacketBuilder,
  PacketStatus,
  PacketValidator,
  serializePacketJson,
  serializePacketZip,
  SignatureType,
  toCeqCompatible,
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

  // 1. Builder creates valid packet
  assert.ok(sample.manifest.title.startsWith("Sample Solar"));
  assert.equal(sample.project.title, "Sunrise Solar Array Phase 1");
  assert.equal(sample.applicants.length, 2);
  assert.equal(sample.processes.length, 2);
  assert.equal(sample.documents.length, 2);
  assert.equal(sample.signatures.length, 1);
  assert.equal(sample.project.latitude, 34.0522);

  // 2. Validator passes good packet
  const goodRes = validator.validate(sample);
  assert.equal(goodRes.valid, true);
  assert.equal(goodRes.issues.filter((i) => i.level === "error").length, 0);

  // 3. Validator catches missing project title
  const bad = new PacketBuilder("Test", "desc")
    .withProject({ title: "", description: "desc" })
    .addApplicant({ name: "Test User" })
    .build();
  const badRes = validator.validate(bad);
  assert.equal(badRes.valid, false);
  assert.ok(badRes.issues.some((i) => i.code === "PROJECT_TITLE"));

  // 4. JSON roundtrip
  const jsonText = serializePacketJson(sample);
  const loadedJson = loadPacketFromJson(jsonText);
  assert.equal(loadedJson.manifest.packet_id, sample.manifest.packet_id);
  assert.equal(loadedJson.project.title, sample.project.title);
  assert.equal(loadedJson.applicants.length, 2);
  assert.equal(loadedJson.custom_fields.demo_flag, true);

  // 5. ZIP roundtrip
  const zipBytes = await serializePacketZip(sample);
  const loadedZip = await loadPacketFromZip(zipBytes);
  assert.equal(loadedZip.packet.manifest.packet_id, sample.manifest.packet_id);
  assert.ok(loadedZip.files.includes("manifest.json"));
  assert.ok(loadedZip.files.includes("ceq_view.json"));
  assert.ok(loadedZip.files.includes("README.txt"));

  // 6. CEQ compatible export
  const ceq = toCeqCompatible(sample);
  assert.ok("project" in ceq);
  assert.ok("processes" in ceq);
  assert.ok("documents" in ceq);
  assert.ok(ceq.standard.startsWith("PermitPacket"));

  // 7. Extractor basic
  const extractor = new AttachmentExtractor();
  const textBytes = new TextEncoder().encode("This is a sample supporting note for the permit application.");
  const info = await extractor.inspectBytes("notes.txt", textBytes);
  assert.equal(info.filename, "notes.txt");
  assert.ok(info.size_bytes > 0);
  assert.ok(info.sha256.length === 64);
  assert.ok(info.text_preview?.includes("sample supporting note"));

  // 8. Status enum
  assert.equal(PacketStatus.SUBMITTED, "submitted");
  assert.equal(PacketStatus.DRAFT, "draft");

  console.log("PASS: 8/8 PermitPacket Standard TypeScript tests passed.");
}

run().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
