import {
  analyzeDocumentDeterministic,
  createAuditEvent,
  DocumentType,
  migratePacket,
  PacketBuilder,
  PacketStatus,
  type PermitPacket,
  SignatureType,
} from "../permitpacket";

export const DEMO_PACKET_ID = "PKT-SUNRISE-001";
const DEMO_TS_CREATED = "2025-12-18T10:00:00.000Z";
const DEMO_TS_SUBMITTED = "2025-12-20T16:00:00.000Z";

export const SAMPLE_SCANNED_FORM_TEXT = `EXAMPLE COUNTY PERMIT APPLICATION FORM
========================================
Project: Sunrise Solar Array Phase 1
Applicant: Alex Rivera, Sunrise Energy LLC
Address: 100 Solar Way, Example City, CA
Description: 5 MW ground-mounted PV array
Valuation: $12,500,000
Permit Number: BP-2025-00481
Signature: /s/ Alex Rivera   Date: 2025-12-20
(This file simulates a scanned wet-signed form.)
`;

export function createDemoPacket(): PermitPacket {
  const intel = analyzeDocumentDeterministic(
    "application_form_scanned.txt",
    SAMPLE_SCANNED_FORM_TEXT
  );

  const base = new PacketBuilder(
    "Sunrise Solar Array – Building & Environmental Permit Packet",
    "Complete demonstration packet bridging scanned attachments to structured data under the PermitPacket Standard."
  )
    .withJurisdiction("Example County, California")
    .withPermitType("building_and_environmental")
    .withStatus(PacketStatus.SUBMITTED)
    .withProject({
      title: "Sunrise Solar Array Phase 1",
      description:
        "Installation of a 5 MW ground-mounted photovoltaic array, inverter stations, access roads, and interconnection infrastructure on approximately 40 acres of previously disturbed agricultural land.",
      project_type: "renewable_energy_solar",
      sector: "energy",
      location_description: "100 Solar Way, Example City, CA",
      latitude: 34.0522,
      longitude: -118.2437,
      lead_agency: "Example County Planning & Building Department",
      estimated_value: 12500000.0,
    })
    .addApplicant({
      name: "Alex Rivera",
      organization: "Sunrise Energy LLC",
      email: "alex.rivera@sunrise.example",
      phone: "+1-555-0100",
      role: "applicant",
    })
    .addApplicant({
      name: "Jordan Lee, PE",
      organization: "Lee Civil & Electrical Engineering",
      email: "jordan@leeeng.example",
      role: "agent",
    })
    .addProcess({
      process_type: "building_permit",
      process_family: "construction",
      lead_agency: "Example County Building Division",
      status: "submitted",
    })
    .addProcess({
      process_type: "NEPA_EA",
      process_family: "environmental_review",
      lead_agency: "USDA Rural Development",
      status: "initiated",
    })
    .addProcess({
      process_type: "electrical_permit",
      process_family: "construction",
      lead_agency: "Example County Building Division",
      status: "submitted",
    })
    .attachData({
      original_filename: "scanned_application_form.txt",
      stored_name: "application_form_scanned.txt",
      document_title: "Scanned Permit Application Form (Wet Signature)",
      document_type: DocumentType.APPLICATION_FORM,
      is_scanned: true,
      is_primary: true,
      size_bytes: new TextEncoder().encode(SAMPLE_SCANNED_FORM_TEXT).byteLength,
      checksum_sha256: "1df3910f8cf6428f47bc394f99eb2cc6a61d929db2b8bb6b01ec2d9a1812f34b",
      mime_type: "text/plain",
      ocr_status: "completed",
      extracted_text_preview: SAMPLE_SCANNED_FORM_TEXT,
    })
    .addDocument({
      title: "Site Plan – Array Layout & Setbacks",
      document_type: DocumentType.SITE_PLAN,
      file_name: "site_plan_v3.pdf",
      is_scanned: false,
      description: "Civil site plan showing array blocks, access, drainage, and property lines.",
      keywords: ["site plan", "setbacks", "array layout"],
    })
    .addDocument({
      title: "Preliminary Electrical Single-Line Diagram",
      document_type: DocumentType.DRAWINGS,
      file_name: "electrical_sld.pdf",
      is_scanned: false,
    })
    .addDocument({
      title: "Biological Resources Assessment (Desktop)",
      document_type: DocumentType.TECHNICAL_REPORT,
      file_name: "bio_resources.pdf",
      is_scanned: false,
      keywords: ["biology", "habitat", "sensitive species"],
    })
    .addSignature({
      signer_name: "Alex Rivera",
      signer_role: "Applicant / Authorized Representative",
      signature_type: SignatureType.WET_SCAN,
      notes: "Wet signature on scanned application form",
    })
    .addSignature({
      signer_name: "Jordan Lee, PE",
      signer_role: "Engineer of Record",
      signature_type: SignatureType.ELECTRONIC,
      notes: "Electronic seal applied to drawings",
    })
    .withNote(
      "This packet demonstrates the PermitPacket Standard: structured data + original scanned evidence in one portable container."
    )
    .withNote("Aligned with CEQ NEPA & Permitting Data and Technology Standard concepts.")
    .withCustom("cloud_dynasty_brand", true)
    .withCustom("standard", "PERMITPACKET-1.0")
    .build();

  const migrated = migratePacket(base);
  migrated.manifest.packet_id = DEMO_PACKET_ID;
  migrated.manifest.created_at = DEMO_TS_CREATED;
  migrated.manifest.updated_at = DEMO_TS_SUBMITTED;
  migrated.manifest.last_updated = DEMO_TS_SUBMITTED;
  migrated.manifest.rule_profile = "building_and_environmental";
  migrated.manifest.assigned_reviewer = "M. Patel, Senior Planner";
  migrated.project.boundary = {
    type: "Polygon",
    crs: "EPSG:4326",
    coordinates: [
      [
        [-118.2462, 34.0504],
        [-118.2412, 34.0504],
        [-118.2412, 34.0540],
        [-118.2462, 34.0540],
        [-118.2462, 34.0504],
      ],
    ],
  };

  // Deterministic entity IDs so multi-instance serverless cold starts match identically
  migrated.project.id = "PRJ-DEMO-01";
  migrated.applicants.forEach((a, i) => {
    a.id = `APP-DEMO-0${i + 1}`;
  });
  migrated.processes.forEach((p, i) => {
    p.id = `PROC-DEMO-0${i + 1}`;
  });
  migrated.documents.forEach((d, i) => {
    d.id = `DOC-DEMO-0${i + 1}`;
  });
  migrated.attachments.forEach((att, i) => {
    att.id = `ATT-DEMO-0${i + 1}`;
    att.document_ref_id = migrated.documents[i]?.id ?? null;
    att.uploaded_at = DEMO_TS_SUBMITTED;
  });
  migrated.signatures.forEach((sig, i) => {
    sig.id = `SIG-DEMO-0${i + 1}`;
    sig.signed_at = DEMO_TS_SUBMITTED;
  });

  if (migrated.processes[0]) {
    migrated.processes[0].permit_number = "BP-2025-00481";
  }

  if (migrated.documents[0]) {
    migrated.documents[0].classification_confidence = intel.classification_confidence;
    migrated.documents[0].quality_score = intel.quality_score;
    migrated.documents[0].needs_human_review = intel.needs_human_review;
  }

  migrated.workflow_history = [
    {
      id: "WFE-DEMO-01",
      from_status: null,
      to_status: PacketStatus.DRAFT,
      actor: "Alex Rivera",
      actor_role: "applicant",
      reason: "Initial permit packet created",
      timestamp: DEMO_TS_CREATED,
    },
    {
      id: "WFE-DEMO-02",
      from_status: PacketStatus.DRAFT,
      to_status: PacketStatus.SUBMITTED,
      actor: "Alex Rivera",
      actor_role: "applicant",
      reason: "Submitted with wet-signed application form and site plan",
      timestamp: DEMO_TS_SUBMITTED,
    },
  ];

  migrated.tasks = [
    {
      id: "TSK-DEMO-01",
      title: "Verify wet-signed form against applicant record",
      assignee: "M. Patel, Senior Planner",
      status: "open",
      due_date: "2027-01-15",
      notes: "Confirm signature date and valuation match engineering estimate.",
      created_at: DEMO_TS_SUBMITTED,
    },
  ];

  migrated.comments = [
    {
      id: "CMT-DEMO-01",
      author: "Alex Rivera",
      author_role: "applicant",
      body: "Wet-signed application scan attached as primary evidence alongside structured project metadata.",
      created_at: DEMO_TS_SUBMITTED,
    },
  ];

  const seedEvent = createAuditEvent({
    action: "packet.seeded",
    actor: "system",
    actor_role: "admin",
    resource_id: DEMO_PACKET_ID,
    outcome: "success",
    summary: "Seeded Sunrise Solar Array Phase 1 demo packet (v1.1.0 schema).",
  });
  seedEvent.id = "AUD-DEMO-01";
  seedEvent.timestamp = DEMO_TS_SUBMITTED;
  migrated.audit_log = [seedEvent];

  return migrated;
}
