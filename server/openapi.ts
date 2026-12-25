import { VERSION } from "../src/permitpacket/index";

export function buildOpenApiSpec() {
  return {
    openapi: "3.1.0",
    info: {
      title: "PERMITPACKET STANDARD API",
      version: VERSION,
      description:
        "Cloud Dynasty structured permit application packet layer API. Supports CEQ NEPA & Permitting Data Standard v1.2 projection, deterministic and AI-assisted document intelligence, workflow transitions, GeoJSON export, and analytics.",
    },
    servers: [{ url: "/api", description: "Default API base path" }],
    paths: {
      "/health": {
        get: { summary: "Service health check", responses: { "200": { description: "Healthy" } } },
      },
      "/capabilities": {
        get: { summary: "Runtime readiness across repository, auth, OCR, PKI, and AI", responses: { "200": { description: "Capabilities summary" } } },
      },
      "/auth/status": {
        get: { summary: "Check auth enforcement and initial admin setup availability", responses: { "200": { description: "Auth status" } } },
      },
      "/auth/setup": {
        post: { summary: "One-time bootstrap route to claim the initial scrypt-hashed admin account", responses: { "201": { description: "Admin claimed" }, "409": { description: "Already claimed" } } },
      },
      "/auth/login": {
        post: { summary: "Authenticate with email/password (or ADMIN_PASSCODE) to receive an HMAC Bearer token", responses: { "200": { description: "Authenticated" }, "401": { description: "Invalid credentials" } } },
      },
      "/auth/me": {
        get: { summary: "Get currently authenticated session principal", responses: { "200": { description: "Principal" }, "401": { description: "Not authenticated" } } },
      },
      "/auth/users": {
        get: { summary: "List user accounts (admin only)", responses: { "200": { description: "Users list" }, "403": { description: "Admin required" } } },
        post: { summary: "Create a user account with role (admin only)", responses: { "201": { description: "User created" }, "403": { description: "Admin required" } } },
      },
      "/packets/{id}/integrity": {
        get: { summary: "Compute canonical SHA-256 packet integrity seal", responses: { "200": { description: "PacketIntegritySeal" }, "404": { description: "Not found" } } },
      },
      "/pki/verify-signature": {
        post: { summary: "Inspect X.509 PEM certificate and verify detached RSA/ECDSA/Ed25519 signature", responses: { "200": { description: "SignatureVerificationReport" }, "400": { description: "Invalid input" } } },
      },
      "/packets": {
        get: { summary: "List permit packets with validation summaries", responses: { "200": { description: "Packet list" } } },
        post: { summary: "Create a permit packet", responses: { "201": { description: "Created" } } },
      },
      "/packets/{id}": {
        get: { summary: "Get full packet, validation report, CEQ view, and GeoJSON", responses: { "200": { description: "Packet detail" }, "404": { description: "Not found" } } },
        put: { summary: "Update a permit packet", responses: { "200": { description: "Updated" } } },
        delete: { summary: "Delete a permit packet", responses: { "200": { description: "Deleted" } } },
      },
      "/packets/{id}/transition": {
        post: { summary: "Transition packet workflow status with RBAC validation", responses: { "200": { description: "Transitioned" }, "403": { description: "Denied" } } },
      },
      "/packets/{id}/tasks": {
        post: { summary: "Add a review task", responses: { "201": { description: "Task created" } } },
      },
      "/packets/{id}/comments": {
        post: { summary: "Add a review comment", responses: { "201": { description: "Comment added" } } },
      },
      "/packets/{id}/attachments": {
        post: { summary: "Upload and verify an attachment (extension allowlist, magic bytes, SHA-256, PDF text-layer OCR)", responses: { "201": { description: "Attached" }, "400": { description: "Rejected file" } } },
      },
      "/packets/{id}/export/json": {
        get: { summary: "Download packet as pure JSON", responses: { "200": { description: "application/json" } } },
      },
      "/packets/{id}/export/zip": {
        get: { summary: "Download packet as portable .ppk.zip container", responses: { "200": { description: "application/zip" } } },
      },
      "/packets/{id}/export/geojson": {
        get: { summary: "Download packet geospatial features as GeoJSON FeatureCollection", responses: { "200": { description: "application/geo+json" } } },
      },
      "/validate": {
        post: { summary: "Validate a packet against schema and jurisdiction rules", responses: { "200": { description: "ValidationResult" } } },
      },
      "/parse-form": {
        post: { summary: "Parse scanned/OCR form text deterministically into structured fields", responses: { "200": { description: "Parsed fields" } } },
      },
      "/intelligence/analyze": {
        post: { summary: "Run deterministic document classification, permit/date/agency extraction, and quality scoring", responses: { "200": { description: "DocumentIntelligenceReport" } } },
      },
      "/ai/analyze-document": {
        post: { summary: "Analyze document text using server-side Gemini (advisory; requires GEMINI_API_KEY)", responses: { "200": { description: "AiDocumentAnalysis" }, "503": { description: "API key not configured" } } },
      },
      "/ai/validate-packet": {
        post: { summary: "Run advisory permit completeness review using server-side Gemini (requires GEMINI_API_KEY)", responses: { "200": { description: "AiValidationAdvisory" }, "503": { description: "API key not configured" } } },
      },
      "/extract": {
        post: { summary: "Inspect file metadata, SHA-256, PDF page estimate, and embedded text OCR preview", responses: { "200": { description: "ExtractedFileInfo" } } },
      },
      "/import": {
        post: { summary: "Import .json or .ppk.zip container with Zip Slip protection", responses: { "201": { description: "Imported" }, "400": { description: "Invalid/unsafe archive" } } },
      },
      "/analytics": {
        get: { summary: "Compute real analytics from all stored packets", responses: { "200": { description: "AnalyticsSummary" } } },
      },
      "/analytics/export/csv": {
        get: { summary: "Export packet analytics report as CSV", responses: { "200": { description: "text/csv" } } },
      },
      "/analytics/export/pdf": {
        get: { summary: "Export live portfolio analytics report as PDF", responses: { "200": { description: "application/pdf" } } },
      },
      "/schema/json": {
        get: { summary: "Draft 2020-12 JSON Schema for PermitPacket manifests", responses: { "200": { description: "application/schema+json" } } },
      },
      "/plugins": {
        get: { summary: "List registered validation plugins", responses: { "200": { description: "Plugin list" } } },
      },
      "/admin/backup": {
        get: { summary: "Export full JSON backup snapshot of stored packets", responses: { "200": { description: "application/json" } } },
      },
      "/webhooks": {
        get: { summary: "List configured outbound webhook subscriptions", responses: { "200": { description: "Webhook list" } } },
        post: { summary: "Register an SSRF-checked HMAC-signed outbound webhook", responses: { "201": { description: "Created" }, "400": { description: "Invalid/blocked URL" } } },
      },
      "/webhooks/{id}": {
        delete: { summary: "Remove an outbound webhook subscription", responses: { "200": { description: "Deleted" }, "404": { description: "Not found" } } },
      },
      "/openapi.json": {
        get: { summary: "OpenAPI 3.1 specification document", responses: { "200": { description: "application/json" } } },
      },
    },
  };
}
