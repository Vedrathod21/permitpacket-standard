"""
PacketValidator – schema and business-rule validation.
"""

from __future__ import annotations

from typing import List, Tuple

from .models import PermitPacket, PacketStatus, DocumentType


class ValidationIssue:
    def __init__(self, level: str, code: str, message: str, path: str = ""):
        self.level = level  # error | warning | info
        self.code = code
        self.message = message
        self.path = path

    def __repr__(self) -> str:
        return f"[{self.level.upper()}] {self.code}: {self.message}"


class PacketValidator:
    """Validates a PermitPacket against structural and business rules."""

    def __init__(self, strict: bool = True):
        self.strict = strict

    def validate(self, packet: PermitPacket) -> Tuple[bool, List[ValidationIssue]]:
        issues: List[ValidationIssue] = []

        # Manifest
        if not packet.manifest.title or not packet.manifest.title.strip():
            issues.append(ValidationIssue("error", "MANIFEST_TITLE", "Packet title is required"))
        if not packet.manifest.packet_id:
            issues.append(ValidationIssue("error", "MANIFEST_ID", "Packet ID is missing"))

        # Project
        if not packet.project.title:
            issues.append(ValidationIssue("error", "PROJECT_TITLE", "Project title is required"))
        if not packet.project.description:
            issues.append(ValidationIssue("error", "PROJECT_DESC", "Project description is required"))

        # Applicants
        if not packet.applicants:
            issues.append(ValidationIssue("error", "NO_APPLICANT", "At least one applicant is required"))
        else:
            for i, app in enumerate(packet.applicants):
                if not app.name:
                    issues.append(
                        ValidationIssue("error", "APPLICANT_NAME", "Applicant name required", f"applicants[{i}]")
                    )

        # Processes recommended
        if not packet.processes:
            issues.append(
                ValidationIssue(
                    "warning",
                    "NO_PROCESS",
                    "No process defined. Recommend at least one (e.g. building_permit, NEPA_EA).",
                )
            )

        # Documents / attachments consistency
        doc_ids = {d.id for d in packet.documents}
        for att in packet.attachments:
            if att.document_ref_id not in doc_ids:
                issues.append(
                    ValidationIssue(
                        "error",
                        "ORPHAN_ATTACHMENT",
                        f"Attachment {att.id} references missing document {att.document_ref_id}",
                    )
                )

        # Signature checks
        for sig in packet.signatures:
            if not sig.signer_name:
                issues.append(ValidationIssue("error", "SIG_NAME", "Signer name required"))

        # Status-specific
        if packet.manifest.status == PacketStatus.SUBMITTED:
            if not packet.signatures:
                issues.append(
                    ValidationIssue(
                        "warning",
                        "SUBMITTED_NO_SIG",
                        "Submitted packets should normally include at least one signature.",
                    )
                )
            if not packet.attachments and not any(
                d.document_type == DocumentType.APPLICATION_FORM for d in packet.documents
            ):
                issues.append(
                    ValidationIssue(
                        "warning",
                        "SUBMITTED_NO_FORM",
                        "Submitted packet lacks an application form or attachments.",
                    )
                )

        # Location recommendation
        if packet.project.latitude is None or packet.project.longitude is None:
            issues.append(
                ValidationIssue(
                    "info",
                    "NO_GEO",
                    "No latitude/longitude provided. GIS data improves review interoperability.",
                )
            )

        errors = [i for i in issues if i.level == "error"]
        is_valid = len(errors) == 0
        return is_valid, issues

    def assert_valid(self, packet: PermitPacket) -> None:
        ok, issues = self.validate(packet)
        if not ok:
            msgs = "; ".join(str(i) for i in issues if i.level == "error")
            raise ValueError(f"PermitPacket validation failed: {msgs}")
