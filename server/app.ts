import express, { type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import {
  analyzeDocumentDeterministic,
  applyWorkflowTransition,
  AttachmentExtractor,
  buildPermitPacketJsonSchema,
  computeAnalytics,
  createAuditEvent,
  DocumentType,
  exportPacketsCsv,
  guessMime,
  listValidationPlugins,
  loadPacketFromJson,
  loadPacketFromZip,
  MAX_ATTACHMENT_BYTES,
  migratePacket,
  newId,
  packetToGeoJson,
  PacketStatus,
  PacketValidator,
  parseScannedFormText,
  type PermitPacket,
  sanitizeFilename,
  serializePacketJson,
  serializePacketZip,
  toCeqCompatible,
  touchManifest,
  type UserRole,
  utcNowIso,
  verifyFileBuffer,
  VERSION,
} from "../src/permitpacket/index";
import { createDemoPacket, SAMPLE_SCANNED_FORM_TEXT } from "../src/data/demoPacket";
import { analyzeDocumentWithGemini, validatePacketWithGemini } from "./gemini";
import { buildOpenApiSpec } from "./openapi";
import { localFileRepository } from "./repository";
import {
  type AuthenticatedPrincipal,
  authenticateUser,
  claimInitialAdmin,
  createUserByAdmin,
  getAuthStatus,
  isAuthRequired,
  listPublicUsers,
  verifySessionToken,
} from "./auth";
import { getOcrProviderStatus, runServerOcrPipeline } from "./ocr";
import { computePacketIntegritySeal, verifyDetachedSignature } from "./pki";
import {
  dispatchWebhookEvent,
  listWebhooks,
  registerWebhook,
  removeWebhook,
} from "./webhooks";
import { generateAnalyticsPdfBuffer } from "./reports";

const RATE_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
const RATE_MAX_REQUESTS = Number(process.env.RATE_LIMIT_MAX_REQUESTS || 120);

export const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(express.json({ limit: "10mb" }));

// API v1 version alias: transparently routes /api/v1/* to /api/*
app.use((req: Request, _res: Response, next: NextFunction) => {
  if (req.url === "/api/v1" || req.url.startsWith("/api/v1/")) {
    req.url = req.url.replace(/^\/api\/v1/, "/api");
  }
  next();
});

// Minimal defensive security headers (no X-Frame-Options to preserve iframe preview)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

// In-memory sliding-window rate limiter for /api/* (bounded map)
const requestBuckets = new Map<string, number[]>();
app.use("/api", (req: Request, res: Response, next: NextFunction) => {
  const key = req.ip || "local";
  const now = Date.now();
  if (requestBuckets.size > 500) {
    for (const [k, list] of requestBuckets.entries()) {
      const fresh = list.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (fresh.length === 0) requestBuckets.delete(k);
      else requestBuckets.set(k, fresh);
    }
  }
  const prev = requestBuckets.get(key) ?? [];
  const active = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (active.length >= RATE_MAX_REQUESTS) {
    res.status(429).json({ error: "Rate limit exceeded. Please wait before retrying." });
    return;
  }
  active.push(now);
  requestBuckets.set(key, active);
  next();
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_ATTACHMENT_BYTES },
});

const validator = new PacketValidator();
const extractor = new AttachmentExtractor();

const repo = localFileRepository;
const loadedStore = repo.loadAll();
const packetStore = loadedStore.packets;
const attachmentStore = loadedStore.attachments;

function getPrincipal(req: Request): AuthenticatedPrincipal | null {
  return verifySessionToken(req.header("authorization"));
}

function requireAuthIfEnabled(req: Request, res: Response, next: NextFunction) {
  const principal = getPrincipal(req);
  if (isAuthRequired() && !principal) {
    res.status(401).json({ error: "Authentication required. Sign in with a valid Bearer token." });
    return;
  }
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const principal = getPrincipal(req);
  if (!principal) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  if (principal.role !== "admin") {
    res.status(403).json({ error: "Administrator role required." });
    return;
  }
  next();
}

const VALID_ROLES = new Set<UserRole>(["applicant", "reviewer", "admin", "auditor"]);
function parseRole(raw: unknown): UserRole {
  return typeof raw === "string" && VALID_ROLES.has(raw as UserRole)
    ? (raw as UserRole)
    : "applicant";
}

function seedDemoPacket(): PermitPacket {
  const demo = createDemoPacket();
  const id = demo.manifest.packet_id;
  packetStore.set(id, demo);
  const storedPath = "attachments/application_form_scanned.txt";
  const demoBytes = new TextEncoder().encode(SAMPLE_SCANNED_FORM_TEXT);
  const files = new Map<string, Uint8Array>();
  files.set(storedPath, demoBytes);
  attachmentStore.set(id, files);
  try {
    repo.persistAttachment(id, storedPath, demoBytes);
    repo.persistPackets(packetStore);
  } catch (err) {
    console.warn("Could not persist seeded demo packet:", err instanceof Error ? err.message : String(err));
  }
  return demo;
}

if (packetStore.size === 0) {
  seedDemoPacket();
}

function buildSummary(packet: PermitPacket) {
  const validation = validator.validate(packet);
  const errorCount = validation.issues.filter((i) => i.level === "error").length;
  const warningCount = validation.issues.filter((i) => i.level === "warning").length;
  return {
    packet_id: packet.manifest.packet_id,
    title: packet.manifest.title,
    status: packet.manifest.status,
    jurisdiction: packet.manifest.jurisdiction,
    permit_type: packet.manifest.permit_type,
    rule_profile: packet.manifest.rule_profile ?? "default",
    project_title: packet.project.title,
    updated_at: packet.manifest.updated_at,
    counts: {
      applicants: packet.applicants.length,
      processes: packet.processes.length,
      documents: packet.documents.length,
      attachments: packet.attachments.length,
      signatures: packet.signatures.length,
      open_tasks: (packet.tasks ?? []).filter((t) => t.status !== "completed").length,
    },
    validation: {
      valid: validation.valid,
      errors: errorCount,
      warnings: warningCount,
      completeness_pct: validation.completeness_pct,
    },
  };
}

function buildPacketResponse(packet: PermitPacket) {
  return {
    packet,
    validation: validator.validate(packet),
    ceqView: toCeqCompatible(packet),
    geoJson: packetToGeoJson(packet),
  };
}

function handleGeminiError(err: unknown, res: Response) {
  const msg = err instanceof Error ? err.message : "AI service error";
  if (msg === "GEMINI_API_KEY_MISSING") {
    res.status(503).json({
      error:
        "Server-side Gemini API key is not configured. Configure GEMINI_API_KEY in Settings > Secrets to enable AI-assisted analysis.",
    });
    return;
  }
  const lower = msg.toLowerCase();
  if (lower.includes("403") || lower.includes("permission_denied") || lower.includes("api_key_invalid")) {
    res.status(403).json({
      error: "Gemini API key was rejected. Check your key in Settings > Secrets.",
    });
    return;
  }
  if (lower.includes("429") || lower.includes("resource_exhausted")) {
    res.status(429).json({
      error: "Gemini API quota exhausted. Please wait or upgrade your tier in Settings > Secrets.",
    });
    return;
  }
  res.status(502).json({ error: `AI analysis failed: ${msg}` });
}

// Health, Capabilities & OpenAPI
app.get("/api/health", (_req: Request, res: Response) => {
  res.json({
    ok: true,
    standard: "PERMITPACKET STANDARD",
    version: VERSION,
    brand: "Cloud Dynasty",
    packetCount: packetStore.size,
    persistence: repo.mode,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

app.get("/api/capabilities", (_req: Request, res: Response) => {
  res.json({
    version: VERSION,
    repository: repo.status(),
    auth: getAuthStatus(),
    ocr: getOcrProviderStatus(),
    pki: {
      x509_inspection: true,
      detached_signature_verification: true,
      trusted_ca_configured: Boolean(process.env.PKI_TRUSTED_CA_PEM?.trim()),
    },
    ai: {
      gemini_configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      advisory_only: true,
    },
  });
});

app.get("/api/openapi.json", (_req: Request, res: Response) => {
  res.json(buildOpenApiSpec());
});

// Local scrypt Authentication & RBAC Management
app.get("/api/auth/status", (_req: Request, res: Response) => {
  res.json(getAuthStatus());
});

app.post("/api/auth/setup", (req: Request, res: Response) => {
  const email = typeof req.body?.email === "string" ? req.body.email : "";
  const name = typeof req.body?.name === "string" ? req.body.name : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const result = claimInitialAdmin({ email, name, password });
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(201).json({ token: result.token, user: result.user });
});

app.post("/api/auth/login", (req: Request, res: Response) => {
  const email = typeof req.body?.email === "string" ? req.body.email : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const result = authenticateUser(email, password);
  if (!result.ok) {
    res.status(401).json({ error: result.error });
    return;
  }
  res.json({ token: result.token, user: result.user });
});

app.get("/api/auth/me", (req: Request, res: Response) => {
  const principal = getPrincipal(req);
  if (!principal) {
    res.status(401).json({ error: "Not authenticated." });
    return;
  }
  res.json({ user: principal });
});

app.get("/api/auth/users", requireAdmin, (_req: Request, res: Response) => {
  res.json({ users: listPublicUsers() });
});

app.post("/api/auth/users", requireAdmin, (req: Request, res: Response) => {
  const email = typeof req.body?.email === "string" ? req.body.email : "";
  const name = typeof req.body?.name === "string" ? req.body.name : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const role = typeof req.body?.role === "string" ? req.body.role : "applicant";
  const result = createUserByAdmin({ email, name, password, role });
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(201).json({ user: result.user });
});

// Analytics, CSV & Live PDF Reports
app.get("/api/analytics", (_req: Request, res: Response) => {
  res.json({ analytics: computeAnalytics(Array.from(packetStore.values())) });
});

app.get("/api/analytics/export/csv", (_req: Request, res: Response) => {
  const csv = exportPacketsCsv(Array.from(packetStore.values()));
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="permitpacket_analytics.csv"`);
  res.send(csv);
});

app.get("/api/analytics/export/pdf", async (_req: Request, res: Response) => {
  try {
    const pdfBuf = await generateAnalyticsPdfBuffer(Array.from(packetStore.values()));
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="permitpacket_portfolio_report.pdf"`);
    res.send(pdfBuf);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to generate PDF report." });
  }
});

// JSON Schema, Plugins, Backup & Outbound Webhooks
app.get("/api/schema/json", (_req: Request, res: Response) => {
  res.json(buildPermitPacketJsonSchema());
});

app.get("/api/plugins", (_req: Request, res: Response) => {
  res.json({ plugins: listValidationPlugins() });
});

app.get("/api/admin/backup", requireAuthIfEnabled, (req: Request, res: Response) => {
  const principal = getPrincipal(req);
  if (principal && principal.role !== "admin") {
    res.status(403).json({ error: "Administrator role required for backup export." });
    return;
  }
  const snapshot = {
    exported_at: utcNowIso(),
    version: VERSION,
    packet_count: packetStore.size,
    packets: Array.from(packetStore.values()),
  };
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="permitpacket_backup.json"`);
  res.send(JSON.stringify(snapshot, null, 2));
});

app.get("/api/webhooks", requireAuthIfEnabled, (_req: Request, res: Response) => {
  res.json({ webhooks: listWebhooks() });
});

app.post("/api/webhooks", requireAuthIfEnabled, (req: Request, res: Response) => {
  const principal = getPrincipal(req);
  if (principal && principal.role !== "admin") {
    res.status(403).json({ error: "Administrator role required to register webhooks." });
    return;
  }
  const result = registerWebhook({
    url: typeof req.body?.url === "string" ? req.body.url : "",
    events: Array.isArray(req.body?.events) ? req.body.events.map(String) : [],
    secret: typeof req.body?.secret === "string" ? req.body.secret : undefined,
    description: typeof req.body?.description === "string" ? req.body.description : undefined,
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json(result);
});

app.delete("/api/webhooks/:id", requireAuthIfEnabled, (req: Request, res: Response) => {
  const principal = getPrincipal(req);
  if (principal && principal.role !== "admin") {
    res.status(403).json({ error: "Administrator role required to remove webhooks." });
    return;
  }
  const ok = removeWebhook(String(req.params.id));
  if (!ok) {
    res.status(404).json({ error: "Webhook not found." });
    return;
  }
  res.json({ ok: true });
});

// List packets
app.get("/api/packets", (_req: Request, res: Response) => {
  const items = Array.from(packetStore.values())
    .sort((a, b) => b.manifest.updated_at.localeCompare(a.manifest.updated_at))
    .map(buildSummary);
  res.json({ packets: items });
});

// Get single packet
app.get("/api/packets/:id", (req: Request, res: Response) => {
  if (packetStore.size === 0) seedDemoPacket();
  const packet = packetStore.get(String(req.params.id));
  if (!packet) {
    res.status(404).json({ error: "Packet not found" });
    return;
  }
  res.json(buildPacketResponse(packet));
});

// Create packet
app.post("/api/packets", requireAuthIfEnabled, (req: Request, res: Response) => {
  try {
    const incoming = req.body as PermitPacket;
    if (!incoming || !incoming.manifest || !incoming.project) {
      res.status(400).json({ error: "Invalid packet payload: manifest and project are required." });
      return;
    }
    const principal = getPrincipal(req);
    const migrated = migratePacket(incoming);
    const packetId = migrated.manifest.packet_id || newId("PKT");
    migrated.manifest.packet_id = packetId;
    migrated.audit_log = migrated.audit_log ?? [];
    migrated.audit_log.push(
      createAuditEvent({
        action: "packet.created",
        actor: principal?.name || migrated.applicants[0]?.name || "user",
        actor_role: principal?.role || "applicant",
        resource_id: packetId,
        outcome: "success",
        summary: `Created packet "${migrated.manifest.title}"`,
      })
    );
    touchManifest(migrated);
    packetStore.set(packetId, migrated);
    if (!attachmentStore.has(packetId)) {
      attachmentStore.set(packetId, new Map());
    }
    repo.persistPackets(packetStore);
    void dispatchWebhookEvent("packet.created", { packet_id: packetId, title: migrated.manifest.title });
    res.status(201).json(buildPacketResponse(migrated));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Failed to create packet" });
  }
});

// Update packet
app.put("/api/packets/:id", requireAuthIfEnabled, (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!packetStore.has(id)) {
    res.status(404).json({ error: "Packet not found" });
    return;
  }
  try {
    const incoming = req.body as PermitPacket;
    if (!incoming || !incoming.manifest || !incoming.project) {
      res.status(400).json({ error: "Invalid packet payload." });
      return;
    }
    const principal = getPrincipal(req);
    const migrated = migratePacket(incoming);
    migrated.manifest.packet_id = id;
    migrated.audit_log = migrated.audit_log ?? [];
    migrated.audit_log.push(
      createAuditEvent({
        action: "packet.updated",
        actor: principal?.name || "workspace-user",
        actor_role: principal?.role || "admin",
        resource_id: id,
        outcome: "success",
        summary: "Saved packet updates and re-ran validation.",
      })
    );
    touchManifest(migrated);
    packetStore.set(id, migrated);
    repo.persistPackets(packetStore);
    void dispatchWebhookEvent("packet.updated", { packet_id: id, status: migrated.manifest.status });
    res.json(buildPacketResponse(migrated));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Failed to update packet" });
  }
});

// Workflow transition (uses verified session identity when authenticated)
app.post("/api/packets/:id/transition", requireAuthIfEnabled, (req: Request, res: Response) => {
  const id = String(req.params.id);
  const packet = packetStore.get(id);
  if (!packet) {
    res.status(404).json({ error: "Packet not found" });
    return;
  }
  const target = req.body?.to_status as PacketStatus;
  if (!Object.values(PacketStatus).includes(target)) {
    res.status(400).json({ error: `Invalid target status "${String(target)}".` });
    return;
  }
  const principal = getPrincipal(req);
  const actor = principal
    ? principal.name
    : typeof req.body?.actor === "string"
    ? req.body.actor
    : "Reviewer";
  const role = principal ? principal.role : parseRole(req.body?.role);
  const reason = typeof req.body?.reason === "string" ? req.body.reason : "";

  const outcome = applyWorkflowTransition(packet, target, actor, role, reason);
  repo.persistPackets(packetStore);
  if (!outcome.ok) {
    res.status(403).json({ error: outcome.error, ...buildPacketResponse(packet) });
    return;
  }
  void dispatchWebhookEvent("packet.transitioned", { packet_id: id, to_status: target, actor, role });
  res.json(buildPacketResponse(packet));
});

// Tasks
app.post("/api/packets/:id/tasks", (req: Request, res: Response) => {
  const id = String(req.params.id);
  const packet = packetStore.get(id);
  if (!packet) {
    res.status(404).json({ error: "Packet not found" });
    return;
  }
  const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
  const assignee = typeof req.body?.assignee === "string" ? req.body.assignee.trim() : "";
  if (!title || !assignee) {
    res.status(400).json({ error: "Task title and assignee are required." });
    return;
  }
  packet.tasks = packet.tasks ?? [];
  packet.tasks.push({
    id: newId("TSK"),
    title,
    assignee,
    status: "open",
    due_date: typeof req.body?.due_date === "string" && req.body.due_date ? req.body.due_date : null,
    notes: typeof req.body?.notes === "string" && req.body.notes ? req.body.notes : null,
    created_at: utcNowIso(),
  });
  touchManifest(packet);
  repo.persistPackets(packetStore);
  res.status(201).json(buildPacketResponse(packet));
});

// Comments
app.post("/api/packets/:id/comments", requireAuthIfEnabled, (req: Request, res: Response) => {
  const id = String(req.params.id);
  const packet = packetStore.get(id);
  if (!packet) {
    res.status(404).json({ error: "Packet not found" });
    return;
  }
  const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";
  if (!body) {
    res.status(400).json({ error: "Comment body is required." });
    return;
  }
  const principal = getPrincipal(req);
  const author = principal
    ? principal.name
    : typeof req.body?.author === "string" && req.body.author.trim()
    ? req.body.author.trim()
    : "Reviewer";
  const authorRole = principal ? principal.role : parseRole(req.body?.author_role);
  packet.comments = packet.comments ?? [];
  packet.comments.push({
    id: newId("CMT"),
    author,
    author_role: authorRole,
    body,
    created_at: utcNowIso(),
  });
  touchManifest(packet);
  repo.persistPackets(packetStore);
  res.status(201).json(buildPacketResponse(packet));
});

// Delete packet
app.delete("/api/packets/:id", requireAuthIfEnabled, (req: Request, res: Response) => {
  const principal = getPrincipal(req);
  if (principal && principal.role !== "admin") {
    res.status(403).json({ error: "Administrator role required to delete packets." });
    return;
  }
  const id = String(req.params.id);
  const deleted = packetStore.delete(id);
  attachmentStore.delete(id);
  if (!deleted) {
    res.status(404).json({ error: "Packet not found" });
    return;
  }
  repo.persistPackets(packetStore);
  repo.removeAttachments(id);
  res.json({ ok: true, packet_id: id });
});

// Validate arbitrary packet payload
app.post("/api/validate", (req: Request, res: Response) => {
  const incoming = req.body as PermitPacket;
  if (!incoming || !incoming.manifest || !incoming.project) {
    res.status(400).json({ error: "Invalid packet payload." });
    return;
  }
  const profile = typeof req.query.profile === "string" ? req.query.profile : undefined;
  res.json(validator.validate(incoming, profile));
});

// CEQ projection
app.post("/api/ceq-view", (req: Request, res: Response) => {
  const incoming = req.body as PermitPacket;
  if (!incoming || !incoming.manifest || !incoming.project) {
    res.status(400).json({ error: "Invalid packet payload." });
    return;
  }
  res.json(toCeqCompatible(incoming));
});

// Deterministic form parser
app.post("/api/parse-form", (req: Request, res: Response) => {
  const text = typeof req.body?.text === "string" ? req.body.text : "";
  if (!text.trim()) {
    res.status(400).json({ error: "Form text is required." });
    return;
  }
  res.json({ parsed: parseScannedFormText(text) });
});

// Deterministic document intelligence analysis
app.post("/api/intelligence/analyze", (req: Request, res: Response) => {
  const filename = typeof req.body?.filename === "string" ? req.body.filename : "document.txt";
  const text = typeof req.body?.text === "string" ? req.body.text : "";
  if (!text.trim()) {
    res.status(400).json({ error: "Document text is required." });
    return;
  }
  res.json({ report: analyzeDocumentDeterministic(sanitizeFilename(filename), text) });
});

// Server-side Gemini AI Document Intelligence (advisory)
app.post("/api/ai/analyze-document", async (req: Request, res: Response) => {
  const filename = typeof req.body?.filename === "string" ? sanitizeFilename(req.body.filename) : "document.txt";
  const text = typeof req.body?.text === "string" ? req.body.text : "";
  if (!text.trim()) {
    res.status(400).json({ error: "Document text is required for AI analysis." });
    return;
  }
  try {
    const analysis = await analyzeDocumentWithGemini(filename, text);
    res.json({ analysis });
  } catch (err) {
    handleGeminiError(err, res);
  }
});

// Server-side Gemini AI Advisory Validation
app.post("/api/ai/validate-packet", async (req: Request, res: Response) => {
  const packetId = typeof req.body?.packet_id === "string" ? req.body.packet_id : "";
  const targetPacket = packetId ? packetStore.get(packetId) : (req.body?.packet as PermitPacket | undefined);
  if (!targetPacket || !targetPacket.manifest || !targetPacket.project) {
    res.status(400).json({ error: "Valid packet or packet_id is required." });
    return;
  }
  try {
    const advisory = await validatePacketWithGemini(targetPacket);
    res.json({ advisory });
  } catch (err) {
    handleGeminiError(err, res);
  }
});

// PKI & Cryptographic Packet Integrity Endpoints
app.get("/api/packets/:id/integrity", (req: Request, res: Response) => {
  const packet = packetStore.get(String(req.params.id));
  if (!packet) {
    res.status(404).json({ error: "Packet not found" });
    return;
  }
  res.json({ seal: computePacketIntegritySeal(packet) });
});

app.post("/api/pki/verify-signature", (req: Request, res: Response) => {
  const certPem = typeof req.body?.cert_pem === "string" ? req.body.cert_pem : "";
  if (!certPem.trim()) {
    res.status(400).json({ error: "cert_pem (PEM X.509 certificate) is required." });
    return;
  }
  const report = verifyDetachedSignature({
    certPem,
    dataText: typeof req.body?.data_text === "string" ? req.body.data_text : undefined,
    dataBase64: typeof req.body?.data_base64 === "string" ? req.body.data_base64 : undefined,
    signatureBase64:
      typeof req.body?.signature_base64 === "string" ? req.body.signature_base64 : undefined,
    caPem: typeof req.body?.ca_pem === "string" ? req.body.ca_pem : undefined,
  });

  // Optionally persist verification outcome onto matching packet signature record
  const packetId = typeof req.body?.packet_id === "string" ? req.body.packet_id : "";
  const sigId = typeof req.body?.signature_id === "string" ? req.body.signature_id : "";
  if (packetId && sigId) {
    const packet = packetStore.get(packetId);
    const sig = packet?.signatures.find((s) => s.id === sigId);
    if (packet && sig) {
      sig.verification_status = report.verification_status;
      packet.audit_log = packet.audit_log ?? [];
      const principal = getPrincipal(req);
      packet.audit_log.push(
        createAuditEvent({
          action: "pki.verify_signature",
          actor: principal?.name || "workspace-user",
          actor_role: principal?.role || "reviewer",
          resource_id: sigId,
          outcome: report.signature_valid === false ? "denied" : "success",
          summary: report.summary,
        })
      );
      touchManifest(packet);
      repo.persistPackets(packetStore);
      void dispatchWebhookEvent("pki.verified", {
        packet_id: packetId,
        signature_id: sigId,
        verification_status: report.verification_status,
      });
    }
  }

  res.json({ report });
});

// Inspect file via AttachmentExtractor + OCR pipeline + security verification
app.post("/api/extract", upload.single("file"), async (req: Request, res: Response) => {
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded." });
    return;
  }
  const safeName = sanitizeFilename(req.file.originalname);
  const check = verifyFileBuffer(safeName, req.file.buffer);
  if (!check.allowed) {
    res.status(400).json({ error: check.reason || "File rejected by security check." });
    return;
  }
  try {
    const info = await extractor.inspectBytes(safeName, req.file.buffer);
    const mime =
      req.file.mimetype && req.file.mimetype !== "application/octet-stream"
        ? req.file.mimetype
        : guessMime(safeName);
    const ocr = await runServerOcrPipeline(safeName, req.file.buffer, mime);
    if (ocr.text && !info.text_preview) {
      info.text_preview = ocr.text.slice(0, 4000);
      info.ocr_status = ocr.status === "completed" ? "completed" : info.ocr_status;
    }
    res.json({ info, security: check, ocr: { provider: ocr.provider, status: ocr.status, confidence: ocr.confidence, notes: ocr.notes } });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Extraction failed" });
  }
});

// Attach verified file to packet (with duplicate checksum detection & intelligence)
app.post(
  "/api/packets/:id/attachments",
  upload.single("file"),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const packet = packetStore.get(id);
    if (!packet) {
      res.status(404).json({ error: "Packet not found" });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: "No file uploaded." });
      return;
    }
    const safeName = sanitizeFilename(req.file.originalname);
    const check = verifyFileBuffer(safeName, req.file.buffer);
    if (!check.allowed) {
      packet.audit_log = packet.audit_log ?? [];
      packet.audit_log.push(
        createAuditEvent({
          action: "attachment.upload",
          actor: "workspace-user",
          actor_role: "applicant",
          resource_id: id,
          outcome: "denied",
          summary: `Rejected upload "${safeName}": ${check.reason}`,
        })
      );
      repo.persistPackets(packetStore);
      res.status(400).json({ error: check.reason || "File rejected by security verification." });
      return;
    }
    try {
      const mime =
        req.file.mimetype && req.file.mimetype !== "application/octet-stream"
          ? req.file.mimetype
          : guessMime(safeName);
      const info = await extractor.inspectBytes(safeName, req.file.buffer);
      const ocr = await runServerOcrPipeline(safeName, req.file.buffer, mime);
      const effectiveText = info.text_preview || ocr.text;
      if (effectiveText && !info.text_preview) {
        info.text_preview = effectiveText.slice(0, 4000);
        info.ocr_status = ocr.status === "completed" ? "completed" : info.ocr_status;
      }
      const intel = effectiveText ? analyzeDocumentDeterministic(safeName, effectiveText) : null;

      const docTypeRaw =
        typeof req.body?.document_type === "string" && req.body.document_type.trim()
          ? req.body.document_type
          : intel?.document_type ?? DocumentType.SCAN;
      const validDocTypes = new Set<string>(Object.values(DocumentType));
      const docType = (validDocTypes.has(docTypeRaw) ? docTypeRaw : DocumentType.SCAN) as DocumentType;
      const title =
        typeof req.body?.document_title === "string" && req.body.document_title.trim()
          ? req.body.document_title.trim()
          : safeName;
      const isScanned = req.body?.is_scanned !== "false";
      const isPrimary = req.body?.is_primary === "true";
      const storedPath = `attachments/${safeName}`;

      const existingDup = packet.documents.find((d) => d.checksum_sha256 === info.sha256);
      const docId = newId("DOC");
      const principal = getPrincipal(req);

      packet.documents.push({
        id: docId,
        document_type: docType,
        title,
        description: null,
        file_name: safeName,
        mime_type: mime,
        page_count: info.page_estimate,
        checksum_sha256: info.sha256,
        is_scanned: isScanned,
        ocr_status: info.ocr_status,
        extracted_text_preview: info.text_preview,
        keywords: [],
        publication_date: null,
        version: existingDup ? (existingDup.version ?? 1) + 1 : 1,
        supersedes_id: null,
        classification_confidence: intel?.classification_confidence ?? null,
        quality_score: intel?.quality_score ?? null,
        needs_human_review: intel ? intel.needs_human_review : true,
        duplicate_of_id: existingDup ? existingDup.id : null,
      });

      packet.attachments.push({
        id: newId("ATT"),
        document_ref_id: docId,
        original_filename: safeName,
        stored_path: storedPath,
        size_bytes: info.size_bytes,
        mime_type: mime,
        uploaded_at: utcNowIso(),
        is_primary: isPrimary,
        checksum_sha256: info.sha256,
      });

      packet.audit_log = packet.audit_log ?? [];
      packet.audit_log.push(
        createAuditEvent({
          action: "attachment.upload",
          actor: principal?.name || "workspace-user",
          actor_role: principal?.role || "applicant",
          resource_id: docId,
          outcome: "success",
          summary: `Uploaded "${safeName}" (${info.size_bytes} bytes, ocr=${ocr.provider}:${ocr.status}).`,
        })
      );

      touchManifest(packet);
      let files = attachmentStore.get(id);
      if (!files) {
        files = new Map();
        attachmentStore.set(id, files);
      }
      const fileBytes = new Uint8Array(req.file.buffer);
      files.set(storedPath, fileBytes);
      repo.persistAttachment(id, storedPath, fileBytes);
      repo.persistPackets(packetStore);
      void dispatchWebhookEvent("attachment.uploaded", {
        packet_id: id,
        document_id: docId,
        file_name: safeName,
        sha256: info.sha256,
      });

      res.status(201).json({
        ...buildPacketResponse(packet),
        extracted: info,
        intelligence: intel,
        ocr: { provider: ocr.provider, status: ocr.status, confidence: ocr.confidence, notes: ocr.notes },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to attach file" });
    }
  }
);

// Exports
app.get("/api/packets/:id/export/json", (req: Request, res: Response) => {
  const id = String(req.params.id);
  const packet = packetStore.get(id);
  if (!packet) {
    res.status(404).json({ error: "Packet not found" });
    return;
  }
  try {
    const json = serializePacketJson(packet, false);
    const slug = sanitizeFilename(packet.manifest.packet_id.toLowerCase());
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${slug}.json"`);
    res.send(json);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Export failed" });
  }
});

app.get("/api/packets/:id/export/zip", async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const packet = packetStore.get(id);
  if (!packet) {
    res.status(404).json({ error: "Packet not found" });
    return;
  }
  try {
    const filesMap = attachmentStore.get(id);
    const contentRecord: Record<string, Uint8Array> = {};
    if (filesMap) {
      for (const [k, v] of filesMap.entries()) {
        contentRecord[k] = v;
      }
    }
    const zipBytes = await serializePacketZip(packet, contentRecord, false);
    const slug = sanitizeFilename(packet.manifest.packet_id.toLowerCase());
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="${slug}.ppk.zip"`);
    res.send(Buffer.from(zipBytes));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "ZIP export failed" });
  }
});

app.get("/api/packets/:id/export/geojson", (req: Request, res: Response) => {
  const id = String(req.params.id);
  const packet = packetStore.get(id);
  if (!packet) {
    res.status(404).json({ error: "Packet not found" });
    return;
  }
  const slug = sanitizeFilename(packet.manifest.packet_id.toLowerCase());
  res.setHeader("Content-Type", "application/geo+json; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${slug}.geojson"`);
  res.send(JSON.stringify(packetToGeoJson(packet), null, 2));
});

// Import .json or .ppk.zip container
app.post("/api/import", upload.single("file"), async (req: Request, res: Response) => {
  if (!req.file) {
    res.status(400).json({ error: "No packet file uploaded (.json or .ppk.zip)." });
    return;
  }
  try {
    const name = req.file.originalname.toLowerCase();
    let packet: PermitPacket;
    const filesMap = new Map<string, Uint8Array>();

    if (name.endsWith(".zip")) {
      const result = await loadPacketFromZip(new Uint8Array(req.file.buffer));
      packet = result.packet;
      for (const [storedPath, preview] of Object.entries(result.attachmentPreviews)) {
        filesMap.set(storedPath, new TextEncoder().encode(preview));
      }
    } else if (name.endsWith(".json")) {
      const text = req.file.buffer.toString("utf-8");
      packet = loadPacketFromJson(text);
    } else {
      res.status(400).json({ error: "Only .json and .ppk.zip packet files are accepted." });
      return;
    }

    const packetId = packet.manifest.packet_id || newId("PKT");
    packet.manifest.packet_id = packetId;
    packet.audit_log = packet.audit_log ?? [];
    packet.audit_log.push(
      createAuditEvent({
        action: "packet.imported",
        actor: "workspace-user",
        actor_role: "admin",
        resource_id: packetId,
        outcome: "success",
        summary: `Imported container "${sanitizeFilename(req.file.originalname)}".`,
      })
    );
    touchManifest(packet);
    packetStore.set(packetId, packet);
    attachmentStore.set(packetId, filesMap);
    for (const [storedPath, bytes] of filesMap.entries()) {
      repo.persistAttachment(packetId, storedPath, bytes);
    }
    repo.persistPackets(packetStore);

    res.status(201).json(buildPacketResponse(packet));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Failed to import packet" });
  }
});

// Reset demo packet
app.post("/api/demo/reset", requireAuthIfEnabled, (_req: Request, res: Response) => {
  const demo = seedDemoPacket();
  res.json(buildPacketResponse(demo));
});

// Global API error handler (never leaks stack traces)
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: `Upload error: ${err.message}` });
    return;
  }
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ error: "Invalid JSON request body." });
    return;
  }
  res.status(500).json({ error: "Unexpected server error." });
});

export default app;
