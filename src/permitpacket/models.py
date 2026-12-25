"""
Core data models for PERMITPACKET STANDARD.
Aligned with CEQ NEPA & Permitting Data and Technology Standard (v1.2)
while adding a practical "packet" container for attachments and
paper-to-digital bridging.
"""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional
from uuid import uuid4

from pydantic import BaseModel, Field, field_validator, ConfigDict


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _new_id(prefix: str = "PP") -> str:
    return f"{prefix}-{uuid4().hex[:12].upper()}"


class PacketStatus(str, Enum):
    DRAFT = "draft"
    SUBMITTED = "submitted"
    UNDER_REVIEW = "under_review"
    ADDITIONAL_INFO_REQUIRED = "additional_info_required"
    APPROVED = "approved"
    DENIED = "denied"
    WITHDRAWN = "withdrawn"
    ARCHIVED = "archived"


class DocumentType(str, Enum):
    APPLICATION_FORM = "application_form"
    SITE_PLAN = "site_plan"
    DRAWINGS = "drawings"
    TECHNICAL_REPORT = "technical_report"
    ENVIRONMENTAL_ASSESSMENT = "environmental_assessment"
    EIS = "environmental_impact_statement"
    CATEGORICAL_EXCLUSION = "categorical_exclusion"
    OWNERSHIP_PROOF = "ownership_proof"
    INSURANCE = "insurance"
    LICENSE = "license"
    AFFIDAVIT = "affidavit"
    CALCULATION = "calculation"
    PHOTO = "photo"
    SCAN = "scan"
    OTHER = "other"


class SignatureType(str, Enum):
    ELECTRONIC = "electronic"
    WET_SCAN = "wet_scan"
    DIGITAL_CERTIFICATE = "digital_certificate"
    NOTARIZED_SCAN = "notarized_scan"


class Applicant(BaseModel):
    """Applicant / sponsor information (maps to CEQ Project.sponsor concepts)."""
    model_config = ConfigDict(extra="allow")

    id: str = Field(default_factory=lambda: _new_id("APP"))
    name: str
    organization: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    role: str = "applicant"  # applicant | agent | owner | contractor


class Project(BaseModel):
    """
    Core project entity – aligns with CEQ Entity 1: Project.
    """
    model_config = ConfigDict(extra="allow")

    id: str = Field(default_factory=lambda: _new_id("PROJ"))
    title: str
    description: str
    project_type: Optional[str] = None
    sector: Optional[str] = None
    location_description: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    lead_agency: Optional[str] = None
    cooperating_agencies: List[str] = Field(default_factory=list)
    status: str = "proposed"
    sponsor: Optional[Applicant] = None
    estimated_value: Optional[float] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None


class Process(BaseModel):
    """
    Process entity – aligns with CEQ Entity 2: Process
    (NEPA review, building permit, environmental permit, etc.).
    """
    model_config = ConfigDict(extra="allow")

    id: str = Field(default_factory=lambda: _new_id("PROC"))
    process_type: str  # e.g. "building_permit", "NEPA_EA", "wetland_permit"
    process_family: Optional[str] = None
    status: str = "initiated"
    lead_agency: Optional[str] = None
    start_date: Optional[str] = None
    target_decision_date: Optional[str] = None
    federal_unique_id: Optional[str] = None


class DocumentRef(BaseModel):
    """Reference to a document that lives inside the packet (or externally)."""
    model_config = ConfigDict(extra="allow")

    id: str = Field(default_factory=lambda: _new_id("DOC"))
    document_type: DocumentType = DocumentType.OTHER
    title: str
    description: Optional[str] = None
    file_name: Optional[str] = None
    mime_type: Optional[str] = None
    page_count: Optional[int] = None
    checksum_sha256: Optional[str] = None
    is_scanned: bool = False
    ocr_status: str = "not_attempted"  # not_attempted | pending | completed | failed
    extracted_text_preview: Optional[str] = None
    keywords: List[str] = Field(default_factory=list)
    publication_date: Optional[str] = None


class Attachment(BaseModel):
    """Physical or digital file attached to the packet."""
    model_config = ConfigDict(extra="allow")

    id: str = Field(default_factory=lambda: _new_id("ATT"))
    document_ref_id: str
    original_filename: str
    stored_path: str  # relative path inside packet container
    size_bytes: int = 0
    mime_type: str = "application/octet-stream"
    uploaded_at: datetime = Field(default_factory=_utcnow)
    is_primary: bool = False


class SignatureBlock(BaseModel):
    """Signature / attestation block supporting both wet-scan and electronic."""
    model_config = ConfigDict(extra="allow")

    id: str = Field(default_factory=lambda: _new_id("SIG"))
    signer_name: str
    signer_role: str
    signature_type: SignatureType = SignatureType.ELECTRONIC
    signed_at: Optional[datetime] = None
    document_ref_id: Optional[str] = None
    certificate_info: Optional[str] = None
    notes: Optional[str] = None


class PacketManifest(BaseModel):
    """Top-level manifest describing the entire PermitPacket."""
    model_config = ConfigDict(extra="allow")

    packet_id: str = Field(default_factory=lambda: _new_id("PKT"))
    standard_version: str = "1.0.0"
    created_at: datetime = Field(default_factory=_utcnow)
    updated_at: datetime = Field(default_factory=_utcnow)
    status: PacketStatus = PacketStatus.DRAFT
    title: str
    description: Optional[str] = None
    jurisdiction: Optional[str] = None
    permit_type: Optional[str] = None
    brand: str = "Cloud Dynasty"
    brand_tagline: str = "Beyond Boundaries. Beyond Time."
    schema_ref: str = "https://clouddynasty.example/standards/permitpacket/v1"
    # Provenance (CEQ-compatible)
    data_record_version: str = "1"
    data_source_agency: Optional[str] = None
    data_source_system: str = "PermitPacket-CloudDynasty"
    last_updated: datetime = Field(default_factory=_utcnow)


class PermitPacket(BaseModel):
    """
    Complete structured permit application packet.
    Bridges scanned attachments → standardized machine-readable data.
    """
    model_config = ConfigDict(extra="allow")

    manifest: PacketManifest
    project: Project
    processes: List[Process] = Field(default_factory=list)
    applicants: List[Applicant] = Field(default_factory=list)
    documents: List[DocumentRef] = Field(default_factory=list)
    attachments: List[Attachment] = Field(default_factory=list)
    signatures: List[SignatureBlock] = Field(default_factory=list)
    custom_fields: Dict[str, Any] = Field(default_factory=dict)
    notes: List[str] = Field(default_factory=list)

    def add_process(self, process: Process) -> None:
        self.processes.append(process)
        self.manifest.updated_at = _utcnow()
        self.manifest.last_updated = _utcnow()

    def add_document(self, doc: DocumentRef) -> None:
        self.documents.append(doc)
        self.manifest.updated_at = _utcnow()
        self.manifest.last_updated = _utcnow()

    def add_attachment(self, att: Attachment) -> None:
        self.attachments.append(att)
        self.manifest.updated_at = _utcnow()
        self.manifest.last_updated = _utcnow()

    def add_signature(self, sig: SignatureBlock) -> None:
        self.signatures.append(sig)
        self.manifest.updated_at = _utcnow()
        self.manifest.last_updated = _utcnow()

    def to_ceq_compatible(self) -> Dict[str, Any]:
        """Export a CEQ-oriented view of the core entities."""
        return {
            "project": self.project.model_dump(mode="json"),
            "processes": [p.model_dump(mode="json") for p in self.processes],
            "documents": [d.model_dump(mode="json") for d in self.documents],
            "applicants": [a.model_dump(mode="json") for a in self.applicants],
            "packet_id": self.manifest.packet_id,
            "status": self.manifest.status.value,
            "standard": "PermitPacket-1.0 + CEQ-NEPA-Permitting-v1.2",
        }
