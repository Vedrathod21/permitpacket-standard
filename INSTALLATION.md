# INSTALLATION & DEPLOYMENT GUIDE — PERMITPACKET STANDARD

## Prerequisites

- **Node.js** 22.x (LTS recommended)
- **npm** (or **Bun** 1.x; `bun.lock` is present for fast audits/installs)
- Optional: a server-side `GEMINI_API_KEY` if you want to enable advisory Gemini AI analysis routes

## Local Development Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure environment variables (optional for core deterministic features):

   Copy `.env.example` to `.env` and adjust values as needed:

   ```dotenv
   GEMINI_API_KEY=
   PORT=3000
   DATA_DIR=
   MAX_UPLOAD_MB=20
   RATE_LIMIT_WINDOW_MS=60000
   RATE_LIMIT_MAX_REQUESTS=120
   ```

   Never commit secrets or expose `GEMINI_API_KEY` to client-side `VITE_` variables.

3. Start the full-stack development server (Express API + Vite middleware on `0.0.0.0:3000`):

   ```bash
   npm run dev
   ```

4. Verify health:

   ```bash
   curl http://localhost:3000/api/health
   ```

   Expected response shape:

   ```json
   {
     "ok": true,
     "standard": "PERMITPACKET STANDARD",
     "version": "1.1.0",
     "brand": "Cloud Dynasty",
     "packetCount": 1,
     "persistence": "local-file",
     "aiConfigured": false
   }
   ```

## Verification Commands

- Type-check: `npm run lint` (`tsc --noEmit`)
- Production frontend build: `npm run build` (`vite build` → `dist/`)
- Core library tests (15 checks): `npm test`
- Live HTTP integration tests (10 checks, requires running server on port 3000): `npm run test:api`
- Regenerate v1.1.0 DOCX & PDF specification files: `npm run docs:generate`
- Dependency vulnerability audit: `bun audit`

## Production Deployment

1. Build the static frontend bundle:

   ```bash
   npm run build
   ```

2. Start the production server with `NODE_ENV=production`:

   ```bash
   NODE_ENV=production PORT=3000 npm start
   ```

   When `NODE_ENV=production` and `dist/` exists, `server.ts` serves the built SPA directly alongside `/api/*`.

## Production Infrastructure Checklist

Before deploying for real multi-agency or public-sector workloads, connect:

1. **Persistent database & object storage** (Firestore or PostgreSQL + GCS/S3) to replace the in-memory `packetStore` and `attachmentStore` maps in `server.ts`.
2. **Identity provider & server-side RBAC** (OIDC / SSO / Firebase Auth) to replace the client-side role preview in the Workflow tab.
3. **External OCR backend** implementing the `OcrProvider` interface in `src/permitpacket/intelligence.ts` for image-only scans and tables.
4. **PKI / e-signature verification** to validate `SignatureBlock` records beyond `wet_scan_evidence` / `unverified_record`.
5. **Centralized audit log sink, monitoring, and backup policies**.
