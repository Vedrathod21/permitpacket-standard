"""
PacketBuilder – fluent construction of a PermitPacket.
"""

from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Optional

from .models import (
    Applicant,
    Attachment,
    DocumentRef,
    DocumentType,
    PacketManifest,
    PacketStatus,
    PermitPacket,
    Process,
    Project,
    SignatureBlock,
    SignatureType,
    _new_id,
    _utcnow,
)


class PacketBuilder:
    """Fluent builder for creating a standards-compliant PermitPacket."""

    def __init__(self, title: str, description: str = ""):
        self._manifest = PacketManifest(title=title, description=description or None)
        self._project: Optional[Project] = None
        self._processes: list[Process] = []
        self._applicants: list[Applicant] = []
        self._documents: list[DocumentRef] = []
        self._attachments: list[Attachment] = []
        self._signatures: list[SignatureBlock] = []
        self._custom: dict = {}
        self._notes: list[str] = []

    def with_jurisdiction(self, jurisdiction: str) -> "PacketBuilder":
        self._manifest.jurisdiction = jurisdiction
        return self

    def with_permit_type(self, permit_type: str) -> "PacketBuilder":
        self._manifest.permit_type = permit_type
        return self

    def with_status(self, status: PacketStatus) -> "PacketBuilder":
        self._manifest.status = status
        return self

    def with_project(
        self,
        title: str,
        description: str,
        project_type: Optional[str] = None,
        sector: Optional[str] = None,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
        lead_agency: Optional[str] = None,
        estimated_value: Optional[float] = None,
    ) -> "PacketBuilder":
        self._project = Project(
            title=title,
            description=description,
            project_type=project_type,
            sector=sector,
            latitude=latitude,
            longitude=longitude,
            lead_agency=lead_agency,
            estimated_value=estimated_value,
        )
        return self

    def add_applicant(
        self,
        name: str,
        organization: Optional[str] = None,
        email: Optional[str] = None,
        phone: Optional[str] = None,
        role: str = "applicant",
    ) -> "PacketBuilder":
        app = Applicant(
            name=name,
            organization=organization,
            email=email,
            phone=phone,
            role=role,
        )
        self._applicants.append(app)
        if self._project and self._project.sponsor is None:
            self._project.sponsor = app
        return self

    def add_process(
        self,
        process_type: str,
        process_family: Optional[str] = None,
        lead_agency: Optional[str] = None,
        status: str = "initiated",
    ) -> "PacketBuilder":
        self._processes.append(
            Process(
                process_type=process_type,
                process_family=process_family,
                lead_agency=lead_agency,
                status=status,
            )
        )
        return self

    def add_document(
        self,
        title: str,
        document_type: DocumentType = DocumentType.OTHER,
        file_name: Optional[str] = None,
        is_scanned: bool = False,
        description: Optional[str] = None,
        keywords: Optional[list[str]] = None,
    ) -> "PacketBuilder":
        doc = DocumentRef(
            title=title,
            document_type=document_type,
            file_name=file_name,
            is_scanned=is_scanned,
            description=description,
            keywords=keywords or [],
        )
        self._documents.append(doc)
        return self

    def attach_file(
        self,
        source_path: str | Path,
        document_title: str,
        document_type: DocumentType = DocumentType.SCAN,
        is_scanned: bool = True,
        is_primary: bool = False,
        stored_name: Optional[str] = None,
    ) -> "PacketBuilder":
        """
        Attach a real file (PDF, image, etc.). The file will be copied
        into the packet container when serialize_packet is called.
        """
        path = Path(source_path)
        if not path.exists():
            raise FileNotFoundError(f"Attachment not found: {source_path}")

        content = path.read_bytes()
        sha = hashlib.sha256(content).hexdigest()
        size = len(content)
        mime = _guess_mime(path.suffix)

        stored = stored_name or path.name
        doc = DocumentRef(
            title=document_title,
            document_type=document_type,
            file_name=stored,
            is_scanned=is_scanned,
            mime_type=mime,
            checksum_sha256=sha,
            ocr_status="not_attempted",
        )
        self._documents.append(doc)

        att = Attachment(
            document_ref_id=doc.id,
            original_filename=path.name,
            stored_path=f"attachments/{stored}",
            size_bytes=size,
            mime_type=mime,
            is_primary=is_primary,
        )
        # stash source for later copy
        att.custom_source_path = str(path)  # type: ignore[attr-defined]
        self._attachments.append(att)
        return self

    def add_signature(
        self,
        signer_name: str,
        signer_role: str,
        signature_type: SignatureType = SignatureType.ELECTRONIC,
        document_ref_id: Optional[str] = None,
        notes: Optional[str] = None,
    ) -> "PacketBuilder":
        self._signatures.append(
            SignatureBlock(
                signer_name=signer_name,
                signer_role=signer_role,
                signature_type=signature_type,
                signed_at=_utcnow(),
                document_ref_id=document_ref_id,
                notes=notes,
            )
        )
        return self

    def with_note(self, note: str) -> "PacketBuilder":
        self._notes.append(note)
        return self

    def with_custom(self, key: str, value) -> "PacketBuilder":
        self._custom[key] = value
        return self

    def build(self) -> PermitPacket:
        if self._project is None:
            raise ValueError("Project is required. Call with_project() first.")
        if not self._applicants:
            raise ValueError("At least one applicant is required.")

        packet = PermitPacket(
            manifest=self._manifest,
            project=self._project,
            processes=self._processes,
            applicants=self._applicants,
            documents=self._documents,
            attachments=self._attachments,
            signatures=self._signatures,
            custom_fields=self._custom,
            notes=self._notes,
        )
        return packet


def _guess_mime(suffix: str) -> str:
    mapping = {
        ".pdf": "application/pdf",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".tif": "image/tiff",
        ".tiff": "image/tiff",
        ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ".txt": "text/plain",
        ".json": "application/json",
    }
    return mapping.get(suffix.lower(), "application/octet-stream")
