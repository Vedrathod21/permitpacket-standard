"""
Serialize / deserialize PermitPacket to a portable ZIP container
or pure JSON.
"""

from __future__ import annotations

import json
import shutil
import zipfile
from pathlib import Path
from typing import Optional

from .models import PermitPacket, Attachment
from .validator import PacketValidator


def serialize_packet(
    packet: PermitPacket,
    output_path: str | Path,
    include_attachments: bool = True,
    validate: bool = True,
) -> Path:
    """
    Write a PermitPacket to a .ppk.zip container (or .json if no attachments).

    Structure of the ZIP:
      manifest.json          – full structured data
      ceq_view.json          – CEQ-compatible projection
      attachments/           – original scanned / uploaded files
      README.txt             – human-readable orientation
    """
    output_path = Path(output_path)
    if validate:
        PacketValidator().assert_valid(packet)

    # Always write a pure JSON sibling for convenience
    json_path = output_path.with_suffix(".json") if output_path.suffix != ".json" else output_path
    data = packet.model_dump(mode="json")
    json_path.write_text(json.dumps(data, indent=2, default=str), encoding="utf-8")

    if not include_attachments or not packet.attachments:
        return json_path

    # Build ZIP container
    zip_path = output_path if str(output_path).endswith(".zip") else output_path.with_suffix(".ppk.zip")
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        # Manifest
        zf.writestr("manifest.json", json.dumps(data, indent=2, default=str))
        zf.writestr(
            "ceq_view.json",
            json.dumps(packet.to_ceq_compatible(), indent=2, default=str),
        )
        zf.writestr(
            "README.txt",
            _readme(packet),
        )

        for att in packet.attachments:
            source = getattr(att, "custom_source_path", None)
            if source and Path(source).exists():
                arcname = att.stored_path
                zf.write(source, arcname)
            else:
                # placeholder
                zf.writestr(
                    att.stored_path,
                    f"[Attachment placeholder for {att.original_filename}]\n",
                )

    return zip_path


def load_packet(path: str | Path) -> PermitPacket:
    """Load a PermitPacket from a .json or .ppk.zip file."""
    path = Path(path)
    if path.suffix == ".zip" or str(path).endswith(".ppk.zip"):
        with zipfile.ZipFile(path, "r") as zf:
            with zf.open("manifest.json") as f:
                data = json.load(f)
    else:
        data = json.loads(path.read_text(encoding="utf-8"))

    return PermitPacket.model_validate(data)


def _readme(packet: PermitPacket) -> str:
    return f"""PERMITPACKET STANDARD
Cloud Dynasty · Beyond Boundaries. Beyond Time.

Packet ID:     {packet.manifest.packet_id}
Title:         {packet.manifest.title}
Status:        {packet.manifest.status.value}
Standard:      PermitPacket v{packet.manifest.standard_version}
Schema:        {packet.manifest.schema_ref}

This container holds:
  - manifest.json   : full structured application data
  - ceq_view.json   : projection compatible with CEQ NEPA & Permitting Data Standard
  - attachments/    : original scanned documents and supporting files

The structured data enables machine-readable review while the attachments
preserve the paper-oriented evidence that agencies still require.

Built with Cloud Dynasty design principles.
"""
