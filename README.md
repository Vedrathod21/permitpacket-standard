# PERMITPACKET STANDARD

**Cloud Dynasty** · Beyond Boundaries. Beyond Time.

A structured permit application **packet layer** that bridges scanned attachments and paper-oriented workflows to machine-readable, standards-aligned data.

Compatible with the **CEQ NEPA & Permitting Data and Technology Standard (v1.2)** while remaining practical for real-world agencies that still receive PDFs, scans, and wet-signed forms.

## Why this exists

Permitting workflows (especially environmental and infrastructure) still involve:

- paper-oriented application packets
- inconsistent forms
- non-standard data
- review delay and rework

Federal direction is explicitly calling for the elimination of paper and the establishment of data standards. PERMITPACKET STANDARD provides the missing **packet container** that:

1. Accepts the reality of scanned attachments
2. Carries structured, machine-readable data
3. Maps cleanly to CEQ entities (Project, Process, Documents, …)
4. Supports both electronic and wet-scan signatures
5. Is portable as a single ZIP or JSON artifact

## Quick start

```bash
pip install -e ".[test]"
pytest -q
```

```python
from permitpacket import PacketBuilder, DocumentType, PacketStatus, serialize_packet

packet = (
    PacketBuilder("My Project Permit Application")
    .with_jurisdiction("Example County")
    .with_permit_type("building")
    .with_project(
        title="Example Project",
        description="A demonstration project",
        latitude=34.05,
        longitude=-118.24,
    )
    .add_applicant(name="Alex Rivera", organization="Example LLC")
    .add_process(process_type="building_permit")
    .add_document(title="Application Form", document_type=DocumentType.APPLICATION_FORM, is_scanned=True)
    .build()
)

path = serialize_packet(packet, "my_packet.json")
print("Wrote", path)
```

## Packet container layout

```
my_packet.ppk.zip
├── manifest.json      # full structured data
├── ceq_view.json      # CEQ-compatible projection
├── attachments/       # original scans / PDFs
└── README.txt
```

## Brand

Designed under **Cloud Dynasty** architecture:

- Eternal · Celestial · Sovereign · Intelligent
- Signature palette: Infinite Black, Midnight Navy, Cloud Silver, Dynasty Gold, Cosmic Blue
- Typography: Cormorant Garamond / Instrument Serif / Manrope / IBM Plex Mono

## License

MIT
