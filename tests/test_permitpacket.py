"""
Tests for PERMITPACKET STANDARD – Cloud Dynasty
"""

import json
import tempfile
from pathlib import Path

import pytest

from permitpacket import (
    PacketBuilder,
    PacketValidator,
    serialize_packet,
    load_packet,
    DocumentType,
    PacketStatus,
    SignatureType,
    AttachmentExtractor,
)


@pytest.fixture
def sample_packet():
    builder = (
        PacketBuilder(
            title="Sample Solar Array Permit Application",
            description="Demonstration packet for a 5 MW solar project",
        )
        .with_jurisdiction("Example County, CA")
        .with_permit_type("building_and_electrical")
        .with_status(PacketStatus.DRAFT)
        .with_project(
            title="Sunrise Solar Array Phase 1",
            description="Installation of a 5 MW ground-mounted photovoltaic array with associated electrical infrastructure.",
            project_type="renewable_energy",
            sector="energy",
            latitude=34.0522,
            longitude=-118.2437,
            lead_agency="Example County Planning Department",
            estimated_value=12_500_000,
        )
        .add_applicant(
            name="Alex Rivera",
            organization="Sunrise Energy LLC",
            email="alex@sunrise.example",
            phone="+1-555-0100",
            role="applicant",
        )
        .add_applicant(
            name="Jordan Lee",
            organization="Lee Engineering",
            email="jordan@leeeng.example",
            role="agent",
        )
        .add_process(
            process_type="building_permit",
            process_family="construction",
            lead_agency="Example County Building Division",
        )
        .add_process(
            process_type="NEPA_EA",
            process_family="environmental",
            lead_agency="USDA Rural Development",
        )
        .add_document(
            title="Permit Application Form",
            document_type=DocumentType.APPLICATION_FORM,
            file_name="application.pdf",
            is_scanned=True,
        )
        .add_document(
            title="Site Plan – Solar Array Layout",
            document_type=DocumentType.SITE_PLAN,
            file_name="site_plan.pdf",
            is_scanned=False,
            keywords=["solar", "layout", "setbacks"],
        )
        .add_signature(
            signer_name="Alex Rivera",
            signer_role="Applicant / Authorized Representative",
            signature_type=SignatureType.ELECTRONIC,
        )
        .with_note("Demo packet created under Cloud Dynasty PermitPacket Standard v1.0")
        .with_custom("demo_flag", True)
    )
    return builder.build()


def test_builder_creates_valid_packet(sample_packet):
    assert sample_packet.manifest.title.startswith("Sample Solar")
    assert sample_packet.project.title == "Sunrise Solar Array Phase 1"
    assert len(sample_packet.applicants) == 2
    assert len(sample_packet.processes) == 2
    assert len(sample_packet.documents) == 2
    assert len(sample_packet.signatures) == 1
    assert sample_packet.project.latitude == 34.0522


def test_validator_passes_good_packet(sample_packet):
    ok, issues = PacketValidator().validate(sample_packet)
    assert ok is True
    errors = [i for i in issues if i.level == "error"]
    assert len(errors) == 0


def test_validator_catches_missing_project_title():
    packet = (
        PacketBuilder("Test", "desc")
        .with_project(title="", description="desc")
        .add_applicant(name="Test User")
        .build()
    )
    ok, issues = PacketValidator().validate(packet)
    assert ok is False
    codes = [i.code for i in issues]
    assert "PROJECT_TITLE" in codes


def test_serialize_and_load_roundtrip(sample_packet, tmp_path):
    out = tmp_path / "demo_packet.json"
    path = serialize_packet(sample_packet, out, include_attachments=False)
    assert path.exists()

    loaded = load_packet(path)
    assert loaded.manifest.packet_id == sample_packet.manifest.packet_id
    assert loaded.project.title == sample_packet.project.title
    assert len(loaded.applicants) == 2
    assert loaded.custom_fields.get("demo_flag") is True


def test_ceq_compatible_export(sample_packet):
    view = sample_packet.to_ceq_compatible()
    assert "project" in view
    assert "processes" in view
    assert "documents" in view
    assert view["standard"].startswith("PermitPacket")


def test_extractor_basic(tmp_path):
    txt = tmp_path / "notes.txt"
    txt.write_text("This is a sample supporting note for the permit application.")
    extractor = AttachmentExtractor()
    info = extractor.inspect_file(txt)
    assert info["filename"] == "notes.txt"
    assert info["size_bytes"] > 0
    assert info["sha256"]
    assert info["text_preview"] is not None
    assert "sample supporting note" in info["text_preview"]


def test_status_enum():
    assert PacketStatus.SUBMITTED.value == "submitted"
    assert PacketStatus.DRAFT.value == "draft"
