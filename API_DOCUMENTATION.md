# API DOCUMENTATION — PERMITPACKET STANDARD v1.1.0

Live OpenAPI 3.1 JSON specification is served at `GET /api/openapi.json`.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service health, persistence mode, and AI configuration status |
| `GET` | `/api/capabilities` | Runtime readiness for repository, auth, OCR, PKI, and AI |
| `GET` | `/api/openapi.json` | OpenAPI 3.1 specification |
| `GET` | `/api/auth/status` | Auth enforcement and first-run admin setup status |
| `POST` | `/api/auth/setup` | Claim initial scrypt-hashed admin account (locks once claimed) |
| `POST` | `/api/auth/login` | Exchange credentials (or `ADMIN_PASSCODE`) for an HMAC Bearer token |
| `GET` | `/api/auth/me` | Return current authenticated principal |
| `GET / POST` | `/api/auth/users` | List or create user accounts (admin only) |
| `GET` | `/api/packets` | List packets with validation and completeness summaries |
| `POST` | `/api/packets` | Create a new permit packet |
| `GET` | `/api/packets/:id` | Get packet, validation report, CEQ view, and GeoJSON |
| `PUT` | `/api/packets/:id` | Update and re-validate a packet |
| `DELETE` | `/api/packets/:id` | Delete a packet (admin enforced when authenticated) |
| `GET` | `/api/packets/:id/integrity` | Compute canonical SHA-256 packet integrity seal |
| `POST` | `/api/pki/verify-signature` | Inspect X.509 PEM certificate & verify detached signature |
| `POST` | `/api/packets/:id/transition` | Transition workflow status (`{ to_status, actor, role, reason }`) |
| `POST` | `/api/packets/:id/tasks` | Add a review task |
| `POST` | `/api/packets/:id/comments` | Add a review comment |
| `POST` | `/api/packets/:id/attachments` | Upload, verify, and run OCR pipeline on an attachment (multipart `file`) |
| `GET` | `/api/packets/:id/export/json` | Download pure JSON manifest |
| `GET` | `/api/packets/:id/export/zip` | Download `.ppk.zip` container |
| `GET` | `/api/packets/:id/export/geojson` | Download GeoJSON `FeatureCollection` |
| `POST` | `/api/validate?profile=...` | Validate a packet against schema and rule profile |
| `POST` | `/api/parse-form` | Deterministic scanned-form field extraction |
| `POST` | `/api/intelligence/analyze` | Deterministic classification, permit/date/agency extraction, quality score |
| `POST` | `/api/ai/analyze-document` | Server-side Gemini advisory document analysis (`GEMINI_API_KEY` required) |
| `POST` | `/api/ai/validate-packet` | Server-side Gemini advisory packet review (`GEMINI_API_KEY` required) |
| `POST` | `/api/extract` | Verify, inspect, and extract embedded PDF text / OCR preview |
| `POST` | `/api/import` | Import `.json` or `.ppk.zip` packet container |
| `GET` | `/api/analytics` | Portfolio analytics calculated from stored packets |
| `GET` | `/api/analytics/export/csv` | Download portfolio CSV report |
| `GET` | `/api/analytics/export/pdf` | Download live portfolio analytics PDF report |
| `GET` | `/api/schema/json` | Draft 2020-12 JSON Schema for PermitPacket manifests |
| `GET` | `/api/plugins` | List registered validation rule plugins |
| `GET` | `/api/admin/backup` | Export JSON snapshot of all stored packets |
| `GET / POST` | `/api/webhooks` | List or register SSRF-checked HMAC-signed outbound webhooks |
| `DELETE` | `/api/webhooks/:id` | Delete an outbound webhook subscription |

All routes are also accessible under the versioned prefix `/api/v1/*` (for example `/api/v1/health`, `/api/v1/packets`).
