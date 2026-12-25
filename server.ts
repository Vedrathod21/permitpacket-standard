import express, { type Request, type Response } from "express";
import multer from "multer";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import { createServer as createViteServer } from "vite";
import {
  AttachmentExtractor,
  DocumentType,
  guessMime,
  loadPacketFromJson,
  loadPacketFromZip,
  newId,
  PacketValidator,
  type PermitPacket,
  serializePacketJson,
  serializePacketZip,
  toCeqCompatible,
  touchManifest,
  utcNowIso,
  VERSION,
} from "./src/permitpacket/index";
import { createDemoPacket, SAMPLE_SCANNED_FORM_TEXT } from "./src/data/demoPacket";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const HOST = "0.0.0.0";

const app = express();
app.use(express.json({ limit: "10mb" }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

const validator = new PacketValidator();
const extractor = new AttachmentExtractor();

// In-memory store (ephemeral, resets on container restart)
const packetStore = new Map<string, PermitPacket>();
const attachmentStore = new Map<string, Map<string, Uint8Array>>();

function seedDemoPacket(): PermitPacket {
  const demo = createDemoPacket();
  const id = demo.manifest.packet_id;
  packetStore.set(id, demo);
  const files = new Map<string, Uint8Array>();
  files.set(
    "attachments/application_form_scanned.txt",
    new TextEncoder().encode(SAMPLE_SCANNED_FORM_TEXT)
  );
  attachmentStore.set(id, files);
  return demo;
}

seedDemoPacket();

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
    project_title: packet.project.title,
    updated_at: packet.manifest.updated_at,
    counts: {
      applicants: packet.applicants.length,
      processes: packet.processes.length,
      documents: packet.documents.length,
      attachments: packet.attachments.length,
      signatures: packet.signatures.length,
    },
    validation: {
      valid: validation.valid,
      errors: errorCount,
      warnings: warningCount,
    },
  };
}

// Health check
app.get("/api/health", (_req: Request, res: Response) => {
  res.json({
    ok: true,
    standard: "PERMITPACKET STANDARD",
    version: VERSION,
    brand: "Cloud Dynasty",
    packetCount: packetStore.size,
  });
});

// List packets
app.get("/api/packets", (_req: Request, res: Response) => {
  const items = Array.from(packetStore.values())
    .sort((a, b) => b.manifest.updated_at.localeCompare(a.manifest.updated_at))
    .map(buildSummary);
  res.json({ packets: items });
});

// Get single packet with validation + CEQ view
app.get("/api/packets/:id", (req: Request, res: Response) => {
  const packet = packetStore.get(String(req.params.id));
  if (!packet) {
    res.status(404).json({ error: "Packet not found" });
    return;
  }
  const validation = validator.validate(packet);
  const ceqView = toCeqCompatible(packet);
  res.json({ packet, validation, ceqView });
});

// Create packet
app.post("/api/packets", (req: Request, res: Response) => {
  try {
    const incoming = req.body as PermitPacket;
    if (!incoming || !incoming.manifest || !incoming.project) {
      res.status(400).json({ error: "Invalid packet payload: manifest and project are required." });
      return;
    }
    const packetId = incoming.manifest.packet_id || newId("PKT");
    incoming.manifest.packet_id = packetId;
    touchManifest(incoming);
    packetStore.set(packetId, incoming);
    if (!attachmentStore.has(packetId)) {
      attachmentStore.set(packetId, new Map());
    }
    const validation = validator.validate(incoming);
    res.status(201).json({ packet: incoming, validation, ceqView: toCeqCompatible(incoming) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Failed to create packet" });
  }
});

// Update packet
app.put("/api/packets/:id", (req: Request, res: Response) => {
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
    incoming.manifest.packet_id = id;
    touchManifest(incoming);
    packetStore.set(id, incoming);
    const validation = validator.validate(incoming);
    res.json({ packet: incoming, validation, ceqView: toCeqCompatible(incoming) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Failed to update packet" });
  }
});

// Delete packet
app.delete("/api/packets/:id", (req: Request, res: Response) => {
  const id = String(req.params.id);
  const deleted = packetStore.delete(id);
  attachmentStore.delete(id);
  if (!deleted) {
    res.status(404).json({ error: "Packet not found" });
    return;
  }
  res.json({ ok: true, packet_id: id });
});

// Validate arbitrary packet payload
app.post("/api/validate", (req: Request, res: Response) => {
  const incoming = req.body as PermitPacket;
  if (!incoming || !incoming.manifest || !incoming.project) {
    res.status(400).json({ error: "Invalid packet payload." });
    return;
  }
  res.json(validator.validate(incoming));
});

// CEQ-compatible projection for arbitrary packet payload
app.post("/api/ceq-view", (req: Request, res: Response) => {
  const incoming = req.body as PermitPacket;
  if (!incoming || !incoming.manifest || !incoming.project) {
    res.status(400).json({ error: "Invalid packet payload." });
    return;
  }
  res.json(toCeqCompatible(incoming));
});

// Inspect file via AttachmentExtractor
app.post("/api/extract", upload.single("file"), async (req: Request, res: Response) => {
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded." });
    return;
  }
  try {
    const info = await extractor.inspectBytes(req.file.originalname, req.file.buffer);
    res.json({ info });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Extraction failed" });
  }
});

// Attach file to an existing packet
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
    try {
      const safeName = path.basename(req.file.originalname).replace(/[^a-zA-Z0-9._-]/g, "_");
      const info = await extractor.inspectBytes(safeName, req.file.buffer);
      const docTypeRaw = typeof req.body?.document_type === "string" ? req.body.document_type : DocumentType.SCAN;
      const validDocTypes = new Set<string>(Object.values(DocumentType));
      const docType = (validDocTypes.has(docTypeRaw) ? docTypeRaw : DocumentType.SCAN) as DocumentType;
      const title =
        typeof req.body?.document_title === "string" && req.body.document_title.trim()
          ? req.body.document_title.trim()
          : safeName;
      const isScanned = req.body?.is_scanned !== "false";
      const isPrimary = req.body?.is_primary === "true";
      const storedPath = `attachments/${safeName}`;

      const docId = newId("DOC");
      const mime = req.file.mimetype && req.file.mimetype !== "application/octet-stream"
        ? req.file.mimetype
        : guessMime(safeName);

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
      });

      packet.attachments.push({
        id: newId("ATT"),
        document_ref_id: docId,
        original_filename: req.file.originalname,
        stored_path: storedPath,
        size_bytes: info.size_bytes,
        mime_type: mime,
        uploaded_at: utcNowIso(),
        is_primary: isPrimary,
      });

      touchManifest(packet);
      let files = attachmentStore.get(id);
      if (!files) {
        files = new Map();
        attachmentStore.set(id, files);
      }
      files.set(storedPath, new Uint8Array(req.file.buffer));

      const validation = validator.validate(packet);
      res.status(201).json({
        packet,
        validation,
        ceqView: toCeqCompatible(packet),
        extracted: info,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to attach file" });
    }
  }
);

// Export packet as pure JSON
app.get("/api/packets/:id/export/json", (req: Request, res: Response) => {
  const id = String(req.params.id);
  const packet = packetStore.get(id);
  if (!packet) {
    res.status(404).json({ error: "Packet not found" });
    return;
  }
  try {
    const json = serializePacketJson(packet, false);
    const slug = packet.manifest.packet_id.toLowerCase();
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${slug}.json"`);
    res.send(json);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Export failed" });
  }
});

// Export packet as portable .ppk.zip container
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
    const slug = packet.manifest.packet_id.toLowerCase();
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="${slug}.ppk.zip"`);
    res.send(Buffer.from(zipBytes));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "ZIP export failed" });
  }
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
    } else {
      const text = req.file.buffer.toString("utf-8");
      packet = loadPacketFromJson(text);
    }

    const packetId = packet.manifest.packet_id || newId("PKT");
    packet.manifest.packet_id = packetId;
    touchManifest(packet);
    packetStore.set(packetId, packet);
    attachmentStore.set(packetId, filesMap);

    const validation = validator.validate(packet);
    res.status(201).json({ packet, validation, ceqView: toCeqCompatible(packet) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Failed to import packet" });
  }
});

// Reset demo packet
app.post("/api/demo/reset", (_req: Request, res: Response) => {
  const demo = seedDemoPacket();
  res.json({
    packet: demo,
    validation: validator.validate(demo),
    ceqView: toCeqCompatible(demo),
  });
});

// Serve frontend
const distPath = path.join(__dirname, "dist");
if (process.env.NODE_ENV === "production" && fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get("*", (_req: Request, res: Response) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
} else {
  const vite = await createViteServer({
    server: { middlewareMode: true, hmr: false },
    appType: "spa",
  });
  app.use(vite.middlewares);
}

app.listen(PORT, HOST, () => {
  console.log(`PERMITPACKET STANDARD server running at http://${HOST}:${PORT}`);
});
