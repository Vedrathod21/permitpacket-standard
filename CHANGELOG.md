# CHANGELOG

## 1.1.0 (2026-12-24)

### Added
- Schema v1.1.0 backward-compatible extensions: `WorkflowEvent`, `ReviewTask`, `PacketComment`, `AuditEvent`, `GeoBoundary`, `DocumentRef` versioning/quality/review fields, `SignatureBlock.verification_status`, and `PacketStatus.RESUBMITTED`.
- Security layer (`src/permitpacket/security.ts`): extension allowlist, magic-byte checks, Zip Slip & archive-bomb limits, filename sanitization, rate limiting, security headers, and redacted audit events.
- Workflow engine (`src/permitpacket/workflow.ts`) enforcing state transitions and role permissions across all 9 statuses.
- Document intelligence engine (`src/permitpacket/intelligence.ts`) with pluggable `OcrProvider`, deterministic classifier, permit/agency/date extraction, quality scoring, and duplicate SHA-256 detection.
- Optional server-side Gemini Interactions API routes (`/api/ai/analyze-document`, `/api/ai/validate-packet`) using `gemini-helium` with `store: false` and explicit advisory disclaimers.
- Enhanced `PacketValidator` with rule profiles, coordinate/boundary validation, cross-document consistency, duplicate detection, and suggested corrections.
- Geospatial engine (`src/permitpacket/geo.ts`) with WGS84 validation and GeoJSON `FeatureCollection` import/export.
- Real-data analytics and CSV export (`src/permitpacket/analytics.ts`), plus OpenAPI 3.1 endpoint (`/api/openapi.json`).
- Cloud Dynasty enterprise workbench tabs: Scan Bridge, Workflow, GIS & CEQ, Analytics, and File Inspector.
- Durable local file persistence (`server/store.ts`) using atomic `data/packets.json` writes and path-confined `data/attachments/` storage (configurable via `DATA_DIR`).
- Generated v1.1.0 DOCX and PDF deliverables in `docs/` via `docs/generate_docs_v1_1.ts` (`npm run docs:generate`).
- Live HTTP integration test suite (`tests/api.integration.test.ts`, `npm run test:api`) and complete root documentation (`README.md`, `INSTALLATION.md`, `FEATURE_GUIDE.md`, `CONTRIBUTING.md`, `MASTER_REPORT.md`).
- Local `scrypt` authentication & HMAC-SHA256 Bearer session tokens (`server/auth.ts`), opt-in enforcement via `REQUIRE_AUTH=true`, and one-time `/api/auth/setup` admin claim.
- Real X.509 PEM certificate inspection, detached signature verification (RSA/ECDSA/Ed25519), and canonical SHA-256 packet integrity seals (`server/pki.ts`).
- Pure-JS embedded PDF text-layer extractor & SSRF-safe external OCR webhook provider (`server/ocr.ts`), plus pluggable `PacketRepository` interface (`server/repository.ts`) and `/api/capabilities`.
- New test suite `tests/security_and_ocr.test.ts` (`npm run test:security`).
- Validation rule plugin registry (`src/permitpacket/plugins.ts`, `GET /api/plugins`), Draft 2020-12 JSON Schema export (`src/permitpacket/schema.ts`, `GET /api/schema/json`), and CLI (`src/cli.ts`, `npm run cli -- help`).
- API v1 versioning alias (`/api/v1/*`), SSRF-safe HMAC-signed outbound webhooks (`server/webhooks.ts`, `/api/webhooks`), live Portfolio PDF report (`server/reports.ts`, `GET /api/analytics/export/pdf`), and admin backup snapshot (`GET /api/admin/backup`).
- Interactive `SecurityTrustPanel` in the Signatures tab showing the canonical SHA-256 packet integrity seal, X.509 certificate verifier, and live PDF report export.
- New test suite `tests/enterprise_extensions.test.ts` (`npm run test:enterprise`).
- Bumped `package.json` version to `1.1.0`.

## 1.0.0
- Initial pure-Python PermitPacket Standard library migrated to Node.js / TypeScript / Express / Vite / React.
