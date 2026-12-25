"""
AttachmentExtractor – lightweight bridge from scanned files to structured hints.
(Real OCR would use Tesseract / cloud vision; this provides a clean extensible interface.)
"""

from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Optional

from .models import DocumentRef, DocumentType


class AttachmentExtractor:
    """
    Extracts basic metadata and (optionally) text from attachments.
    Designed so a real OCR backend can be plugged in later.
    """

    def __init__(self, ocr_backend: Optional[str] = None):
        self.ocr_backend = ocr_backend  # "tesseract" | "none" | future

    def inspect_file(self, path: str | Path) -> dict:
        path = Path(path)
        if not path.exists():
            raise FileNotFoundError(path)

        content = path.read_bytes()
        sha = hashlib.sha256(content).hexdigest()
        size = len(content)
        suffix = path.suffix.lower()

        info = {
            "filename": path.name,
            "size_bytes": size,
            "sha256": sha,
            "suffix": suffix,
            "is_pdf": suffix == ".pdf",
            "is_image": suffix in {".png", ".jpg", ".jpeg", ".tif", ".tiff"},
            "page_estimate": None,
            "text_preview": None,
            "ocr_status": "not_attempted",
        }

        # Minimal PDF page count heuristic (no heavy deps)
        if info["is_pdf"]:
            try:
                # Count /Type /Page occurrences (approximate)
                text = content.decode("latin-1", errors="ignore")
                pages = text.count("/Type /Page") - text.count("/Type /Pages")
                info["page_estimate"] = max(1, pages) if pages > 0 else 1
            except Exception:
                info["page_estimate"] = 1

        # Placeholder text extraction for demo / pure-text files
        if suffix == ".txt":
            try:
                preview = path.read_text(encoding="utf-8", errors="ignore")[:500]
                info["text_preview"] = preview
                info["ocr_status"] = "completed"
            except Exception:
                pass

        return info

    def enrich_document_ref(self, doc: DocumentRef, path: str | Path) -> DocumentRef:
        info = self.inspect_file(path)
        doc.file_name = info["filename"]
        doc.checksum_sha256 = info["sha256"]
        doc.page_count = info.get("page_estimate")
        doc.ocr_status = info.get("ocr_status", "not_attempted")
        if info.get("text_preview"):
            doc.extracted_text_preview = info["text_preview"]
        return doc
