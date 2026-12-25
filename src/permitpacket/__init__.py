"""
PERMITPACKET STANDARD
Cloud Dynasty · Beyond Boundaries. Beyond Time.

A structured permit application packet layer that bridges scanned
attachments and paper-oriented workflows to machine-readable,
standards-aligned data (CEQ NEPA & Permitting Data and Technology
Standard compatible).
"""

__version__ = "1.0.0"
__brand__ = "Cloud Dynasty"
__tagline__ = "Beyond Boundaries. Beyond Time."

from .models import (
    PermitPacket,
    Applicant,
    Project,
    Process,
    DocumentRef,
    Attachment,
    SignatureBlock,
    PacketManifest,
    DocumentType,
    PacketStatus,
    SignatureType,
)
from .builder import PacketBuilder
from .validator import PacketValidator
from .serializer import serialize_packet, load_packet
from .extractor import AttachmentExtractor

__all__ = [
    "PermitPacket",
    "Applicant",
    "Project",
    "Process",
    "DocumentRef",
    "Attachment",
    "SignatureBlock",
    "PacketManifest",
    "DocumentType",
    "PacketStatus",
    "SignatureType",
    "PacketBuilder",
    "PacketValidator",
    "serialize_packet",
    "load_packet",
    "AttachmentExtractor",
    "__version__",
]
