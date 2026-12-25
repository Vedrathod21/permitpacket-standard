#!/usr/bin/env python3
"""
Create a fully formed demo PermitPacket and write it to disk.
"""

from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from permitpacket import (
    PacketBuilder,
    DocumentType,
    PacketStatus,
    SignatureType,
    serialize_packet,
    PacketValidator,
)

OUT_DIR = Path(__file__).resolve().parent / "output"
OUT_DIR.mkdir(exist_ok=True)

# Create a small text "scan" to attach
sample_scan = OUT_DIR / "scanned_application_form.txt"
sample_scan.write_text(
    """EXAMPLE COUNTY PERMIT APPLICATION FORM
========================================
Project: Sunrise Solar Array Phase 1
Applicant: Alex Rivera, Sunrise Energy LLC
Address: 100 Solar Way, Example City, CA
Description: 5 MW ground-mounted PV array
Valuation: $12,500,000
Signature: /s/ Alex Rivera   Date: 2025-12-20
(This file simulates a scanned wet-signed form.)
""",
    encoding="utf-8",
)

packet = (
    PacketBuilder(
        title="Sunrise Solar Array – Building & Environmental Permit Packet",
        description="Complete demonstration packet bridging scanned attachments to structured data under the PermitPacket Standard.",
    )
    .with_jurisdiction("Example County, California")
    .with_permit_type("building_and_environmental")
    .with_status(PacketStatus.SUBMITTED)
    .with_project(
        title="Sunrise Solar Array Phase 1",
        description=(
            "Installation of a 5 MW ground-mounted photovoltaic array, "
            "inverter stations, access roads, and interconnection infrastructure "
            "on approximately 40 acres of previously disturbed agricultural land."
        ),
        project_type="renewable_energy_solar",
        sector="energy",
        latitude=34.0522,
        longitude=-118.2437,
        lead_agency="Example County Planning & Building Department",
        estimated_value=12_500_000.0,
    )
    .add_applicant(
        name="Alex Rivera",
        organization="Sunrise Energy LLC",
        email="alex.rivera@sunrise.example",
        phone="+1-555-0100",
        role="applicant",
    )
    .add_applicant(
        name="Jordan Lee, PE",
        organization="Lee Civil & Electrical Engineering",
        email="jordan@leeeng.example",
        role="agent",
    )
    .add_process(
        process_type="building_permit",
        process_family="construction",
        lead_agency="Example County Building Division",
        status="submitted",
    )
    .add_process(
        process_type="NEPA_EA",
        process_family="environmental_review",
        lead_agency="USDA Rural Development",
        status="initiated",
    )
    .add_process(
        process_type="electrical_permit",
        process_family="construction",
        lead_agency="Example County Building Division",
        status="submitted",
    )
    .attach_file(
        source_path=sample_scan,
        document_title="Scanned Permit Application Form (Wet Signature)",
        document_type=DocumentType.APPLICATION_FORM,
        is_scanned=True,
        is_primary=True,
        stored_name="application_form_scanned.txt",
    )
    .add_document(
        title="Site Plan – Array Layout & Setbacks",
        document_type=DocumentType.SITE_PLAN,
        file_name="site_plan_v3.pdf",
        is_scanned=False,
        description="Civil site plan showing array blocks, access, drainage, and property lines.",
        keywords=["site plan", "setbacks", "array layout"],
    )
    .add_document(
        title="Preliminary Electrical Single-Line Diagram",
        document_type=DocumentType.DRAWINGS,
        file_name="electrical_sld.pdf",
        is_scanned=False,
    )
    .add_document(
        title="Biological Resources Assessment (Desktop)",
        document_type=DocumentType.TECHNICAL_REPORT,
        file_name="bio_resources.pdf",
        is_scanned=False,
        keywords=["biology", "habitat", "sensitive species"],
    )
    .add_signature(
        signer_name="Alex Rivera",
        signer_role="Applicant / Authorized Representative",
        signature_type=SignatureType.WET_SCAN,
        notes="Wet signature on scanned application form",
    )
    .add_signature(
        signer_name="Jordan Lee, PE",
        signer_role="Engineer of Record",
        signature_type=SignatureType.ELECTRONIC,
        notes="Electronic seal applied to drawings",
    )
    .with_note(
        "This packet demonstrates the PermitPacket Standard: "
        "structured data + original scanned evidence in one portable container."
    )
    .with_note("Aligned with CEQ NEPA & Permitting Data and Technology Standard concepts.")
    .with_custom("cloud_dynasty_brand", True)
    .with_custom("standard", "PERMITPACKET-1.0")
    .build()
)

# Validate
ok, issues = PacketValidator().validate(packet)
print("Validation:", "PASS" if ok else "FAIL")
for i in issues:
    print(" ", i)

# Serialize
json_path = serialize_packet(packet, OUT_DIR / "sunrise_solar_packet.json", include_attachments=False)
zip_path = serialize_packet(packet, OUT_DIR / "sunrise_solar_packet.ppk.zip", include_attachments=True)

print("Wrote JSON :", json_path)
print("Wrote ZIP  :", zip_path)
print("Packet ID  :", packet.manifest.packet_id)
print("CEQ view keys:", list(packet.to_ceq_compatible().keys()))
