# ARCHITECTURE — PERMITPACKET STANDARD (Cloud Dynasty)

## Overview

PERMITPACKET STANDARD is structured as a modular monolith in TypeScript / Node.js 22 serving both a typed domain library (`src/permitpacket/`) and an Express + React web workbench (`server.ts`, `src/App.tsx`).

## Runtime Layers

1. **Core Data Layer (`src/permitpacket/models.ts`)**
   - Backward-compatible schema v1.1.0 aligned with CEQ NEPA & Permitting Data and Technology Standard (v1.2).
   - Entities: `PacketManifest`, `Project`, `Process`, `Applicant`, `DocumentRef`, `Attachment`, `SignatureBlock`, `WorkflowEvent`, `ReviewTask`, `PacketComment`, `AuditEvent`, `GeoBoundary`.
   - Includes `migratePacket()` to upgrade v1.0.0 packets without data loss.
2. **Packet Builder (`src/permitpacket/builder.ts`)** — Fluent constructor for standards-aligned packets.
3. **Document Intelligence & Parser (`src/permitpacket/parser.ts`, `intelligence.ts`, `extractor.ts`)**
   - Pluggable `OcrProvider` interface (ships with `localTextOcrProvider`).
   - Deterministic form extraction, document classification, permit number/agency/date extraction, quality score, and duplicate SHA-256 detection.
   - Optional server-side Gemini Interactions API integration (`server/gemini.ts`) using `gemini-helium` with `store: false`.
4. **Validation Engine (`src/permitpacket/validator.ts`)**
   - Structural, integrity, date, email, negative-value, coordinate/boundary, duplicate checksum, cross-document consistency, and rule-profile validation (`default`, `building_and_environmental`, `environmental_review`, `renewable_energy_solar`).
5. **Workflow Engine (`src/permitpacket/workflow.ts`)**
   - Enforces valid transitions across all 9 statuses (`draft`, `submitted`, `under_review`, `additional_info_required`, `resubmitted`, `approved`, `denied`, `withdrawn`, `archived`) and role permissions (`applicant`, `reviewer`, `admin`, `auditor`).
6. **Security Layer (`src/permitpacket/security.ts`, `serializer.ts`)**
   - Extension allowlist, magic-byte verification, filename sanitization, Zip Slip / archive-bomb protection, sliding-window rate limiting, and redacted audit events.
7. **Geospatial Engine (`src/permitpacket/geo.ts`)** — WGS84 (`EPSG:4326`) coordinate & closed Polygon validation, GeoJSON `FeatureCollection` import/export.
8. **Analytics & Reporting (`src/permitpacket/analytics.ts`)** — Live computed metrics and CSV report generation from stored packets.
9. **API & OpenAPI (`server.ts`, `server/openapi.ts`)** — REST endpoints and OpenAPI 3.1 document at `/api/openapi.json`.
10. **Enterprise Workbench UI (`src/App.tsx`, `src/components/`)** — Cloud Dynasty interface with Overview, Scan Bridge, Workflow, Entities, Documents, Signatures, Validation, GIS & CEQ, Analytics, Manifest, and File Inspector.

## Persistence Note

`server/store.ts` persists packets atomically to `data/packets.json` (temp-file write + rename) and stores uploaded attachment binaries inside path-confined `data/attachments/<packetId>/` directories (configurable via `DATA_DIR`). Multi-node cloud deployments can swap `server/store.ts` for a managed database and object store without changing domain modules.
