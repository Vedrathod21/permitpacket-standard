# SECURITY — PERMITPACKET STANDARD

## Implemented Safeguards

- **Upload Validation**: Enforces file extension allowlist (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.tif`, `.tiff`, `.txt`, `.json`, `.csv`, `.geojson`, `.docx`), 20 MB per-file cap, and binary magic-byte checks (PDF, PNG, JPEG, TIFF, DOCX/ZIP) plus null-byte rejection for text formats.
- **ZIP Archive Safety**: `loadPacketFromZip()` rejects path traversal segments (`..`, `.`), absolute paths, drive letters, backslashes, null bytes, archives over 200 entries, entries over 25 MB, and total uncompressed payloads over 50 MB.
- **Filename Sanitization**: Strips directory components and unsafe characters before storage or `Content-Disposition` headers.
- **API Hygiene**: Rate limiting (`RATE_LIMIT_MAX_REQUESTS` per `RATE_LIMIT_WINDOW_MS`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, disabled `x-powered-by`, and structured errors without stack traces.
- **Secret Isolation**: `GEMINI_API_KEY` is read strictly server-side in `server/gemini.ts` and never sent to or collected in the browser.
- **Honest Signature Semantics**: Signature blocks explicitly record `verification_status` (`unverified_record`, `wet_scan_evidence`, `pending_pki_verification`, `provider_verified`) so unverified records are never represented as cryptographically verified signatures.
- **Audit Logging**: Records transition, upload, import, and mutation actions with actor, role, resource ID, outcome, and timestamp.
- **Path-Confined Local Persistence**: `server/store.ts` writes `packets.json` atomically via temp-file rename and enforces `sanitizeFilename()` + `path.resolve()` boundary checks inside `data/attachments/`.
- **Local Auth & Server-Enforced RBAC**: `server/auth.ts` provides `scrypt`-hashed accounts (with per-user random salts), `crypto.timingSafeEqual` verification, one-time first-run admin setup (`/api/auth/setup`), and HMAC-SHA256 Bearer session tokens. Set `REQUIRE_AUTH=true` to mandate authentication on all mutations.
- **Cryptographic PKI & Integrity Seals**: `server/pki.ts` inspects X.509 PEM certificates, verifies detached RSA/ECDSA/Ed25519 signatures, and computes canonical SHA-256 packet integrity seals. Unchained/self-signed certificates are honestly labeled `untrusted_chain` / `pending_pki_verification` unless verified against `PKI_TRUSTED_CA_PEM` or a supplied CA.
- **PDF Stream OCR & Webhook SSRF Checks**: `server/ocr.ts` extracts embedded PDF text layers locally and blocks loopback, private, and cloud-metadata addresses when invoking an optional `OCR_PROVIDER_URL`.

## Production Requirements Requiring External Providers

- Managed multi-node cloud database & encrypted object storage (`DATABASE_URL` / `STORAGE_BUCKET` adapter swap in `server/repository.ts`).
- Enterprise OIDC / SSO identity federation and external antivirus scanning for public-sector multi-tenant deployments.
- External OCR service (`OCR_PROVIDER_URL`) for raster-only scanned images, trusted CA bundle (`PKI_TRUSTED_CA_PEM`) for production certificates, and optional `GEMINI_API_KEY` for advisory AI analysis.
