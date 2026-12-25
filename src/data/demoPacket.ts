import {
  DocumentType,
  PacketBuilder,
  PacketStatus,
  type PermitPacket,
  SignatureType,
} from "../permitpacket";

export const SAMPLE_SCANNED_FORM_TEXT = `EXAMPLE COUNTY PERMIT APPLICATION FORM
========================================
Project: Sunrise Solar Array Phase 1
Applicant: Alex Rivera, Sunrise Energy LLC
Address: 100 Solar Way, Example City, CA
Description: 5 MW ground-mounted PV array
Valuation: $12,500,000
Signature: /s/ Alex Rivera   Date: 2025-12-20
(This file simulates a scanned wet-signed form.)
`;

export function createDemoPacket(): PermitPacket {
  return new PacketBuilder(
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
      size_bytes: 361,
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
}
