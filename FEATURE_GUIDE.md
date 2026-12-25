# FEATURE GUIDE — PERMITPACKET STANDARD v1.1.0

The Cloud Dynasty workbench exposes 11 integrated views backed by the typed `src/permitpacket/` library and Express REST API.

## Workbench Views

1. **Overview** — Displays packet identity, status, jurisdiction, CEQ alignment summary, completeness score, validation status, entity counts, and quick exports (`.json`, `.ppk.zip`, `.geojson`).
2. **Scan Bridge** — Converts raw/OCR text from scanned application forms into structured packet fields using deterministic parsing (`parseScannedFormText` + `analyzeDocumentDeterministic`). When `GEMINI_API_KEY` is configured server-side, also offers optional advisory Gemini document analysis (clearly labeled non-authoritative).
3. **Workflow** — Manages the 9-state permit lifecycle (`draft`, `submitted`, `under_review`, `additional_info_required`, `resubmitted`, `approved`, `denied`, `withdrawn`, `archived`). Enforces legal transitions and role permissions across `applicant`, `reviewer`, `admin`, and `auditor` (interactive role preview), with review tasks, comments, workflow history, and audit log viewer.
4. **Entities** — Inspects and edits `Project`, `Applicant`, and `Process` records aligned with CEQ Entity 1 (Project) and Entity 2 (Process).
5. **Documents** — Uploads supporting attachments with extension allowlisting, magic-byte validation, SHA-256 hashing, PDF page estimation, deterministic classification, quality scoring (0–100), version counters, duplicate checksum detection, and `needs_human_review` flags.
6. **Signatures** — Tracks electronic, wet-scan, digital-certificate, and notarized-scan signatures with explicit `verification_status` values (`unverified_record`, `wet_scan_evidence`, `pending_pki_verification`, `provider_verified`).
7. **Validation** — Runs structural, integrity, date, email, negative-value, coordinate/boundary, duplicate checksum, cross-document consistency, and jurisdiction rule-profile checks (`default`, `building_and_environmental`, `environmental_review`, `renewable_energy_solar`). Returns structured issues with error code, severity, affected field, source document, suggested correction, and status. Optional Gemini advisory review is available when `GEMINI_API_KEY` is configured.
8. **GIS & CEQ** — Validates WGS84 (`EPSG:4326`) coordinates and closed Polygon boundaries, imports/exports GeoJSON `FeatureCollection` artifacts, and displays the live `ceq_view.json` projection.
9. **Analytics** — Computes live portfolio metrics (packet count, validation pass rate, average completeness, total documents/attachments, duplicate groups, open tasks, agency workload) directly from stored packets, with CSV export and OpenAPI 3.1 link.
10. **Manifest** — Inspects the raw `manifest.json` envelope (`schema_version`, `packet_id`, timestamps, provenance, rule profile, custom metadata).
11. **Inspector** — Allows ad-hoc inspection of uploaded files via `POST /api/extract` without attaching them to a packet, showing MIME type, size, magic-byte verification result, SHA-256 digest, page estimate, and text preview.

## Core Programmatic Capabilities

- **Backward-Compatible Schema Migration (`migratePacket`)** — Automatically upgrades v1.0.0 packets on JSON or ZIP load without losing existing identifiers or custom properties.
- **Pluggable OCR Interface (`OcrProvider`)** — Ships with `localTextOcrProvider`; external OCR engines (e.g. Tesseract, cloud vision) implement the same contract.
- **Container Portability (`serializer.ts`)** — Round-trip serialization to JSON and `.ppk.zip` with Zip Slip, path traversal, entry-count (200), per-entry (25 MB), and total payload (50 MB) safety limits.
- **Structured Audit Trail (`createAuditEvent`)** — Records creation, updates, transitions, uploads (including rejected uploads), and imports with actor, role, resource ID, outcome, and ISO timestamp.

## What Is Advisory vs Authoritative

- Deterministic rules (`PacketValidator`, `workflow.ts`, `security.ts`) enforce structural, transition, and upload checks.
- AI analysis (`/api/ai/*`) is strictly advisory and requires human review before any permitting decision.
- Signature records do not perform cryptographic certificate validation unless connected to an external PKI provider.
