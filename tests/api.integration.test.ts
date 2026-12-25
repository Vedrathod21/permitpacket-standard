import assert from "node:assert/strict";
import JSZip from "jszip";
import { PacketBuilder, PacketStatus, DocumentType } from "../src/permitpacket/index";

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";

async function jsonRequest(path: string, init?: RequestInit) {
  const res = await fetch(`${BASE}${path}`, init);
  const body = await res.json().catch(() => null);
  return { res, body };
}

async function run() {
  let passed = 0;
  let createdPacketId: string | null = null;
  let importedPacketId: string | null = null;

  try {
    // 1. Health endpoint
    const health = await jsonRequest("/api/health");
    assert.equal(health.res.status, 200);
    assert.equal(health.body.ok, true);
    assert.equal(health.body.version, "1.1.0");
    assert.equal(health.body.persistence, "local-file");
    assert.equal(typeof health.body.aiConfigured, "boolean");
    passed++;

    // 2. OpenAPI 3.1 specification
    const openapi = await jsonRequest("/api/openapi.json");
    assert.equal(openapi.res.status, 200);
    assert.equal(openapi.body.openapi, "3.1.0");
    assert.ok(openapi.body.paths && Object.keys(openapi.body.paths).length > 0);
    passed++;

    // 3. Analytics & CSV export
    const analytics = await jsonRequest("/api/analytics");
    assert.equal(analytics.res.status, 200);
    assert.ok(analytics.body.analytics.total_packets >= 1);
    const csvRes = await fetch(`${BASE}/api/analytics/export/csv`);
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.startsWith("packet_id,title,status,"));
    passed++;

    // 4. Create packet, read, update
    const draft = new PacketBuilder("Integration Test Solar Packet", "Automated HTTP test")
      .withJurisdiction("Test County")
      .withPermitType("building")
      .withStatus(PacketStatus.DRAFT)
      .withProject({
        title: "Test Array 1",
        description: "Test installation",
        latitude: 34.05,
        longitude: -118.24,
      })
      .addApplicant({ name: "Test Applicant", email: "test@example.com" })
      .addProcess({ process_type: "building_permit" })
      .addDocument({
        title: "App Form",
        document_type: DocumentType.APPLICATION_FORM,
        is_scanned: true,
      })
      .build();

    const created = await jsonRequest("/api/packets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });
    assert.equal(created.res.status, 201);
    createdPacketId = created.body.packet.manifest.packet_id;
    assert.ok(createdPacketId);

    const fetched = await jsonRequest(`/api/packets/${createdPacketId}`);
    assert.equal(fetched.res.status, 200);
    assert.equal(fetched.body.packet.project.title, "Test Array 1");
    passed++;

    // 5. Workflow transition RBAC enforcement
    const deniedSkip = await jsonRequest(`/api/packets/${createdPacketId}/transition`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to_status: PacketStatus.APPROVED,
        actor: "Test Applicant",
        role: "applicant",
        reason: "Attempt invalid skip",
      }),
    });
    assert.equal(deniedSkip.res.status, 403);

    const submitted = await jsonRequest(`/api/packets/${createdPacketId}/transition`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to_status: PacketStatus.SUBMITTED,
        actor: "Test Applicant",
        role: "applicant",
        reason: "Complete for intake",
      }),
    });
    assert.equal(submitted.res.status, 200);
    assert.equal(submitted.body.packet.manifest.status, PacketStatus.SUBMITTED);
    passed++;

    // 6. Task & comment creation
    const taskRes = await jsonRequest(`/api/packets/${createdPacketId}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Verify setbacks", assignee: "Intake Team" }),
    });
    assert.equal(taskRes.res.status, 201);
    assert.equal(taskRes.body.packet.tasks.length, 1);

    const commentRes = await jsonRequest(`/api/packets/${createdPacketId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ author: "Intake Team", author_role: "reviewer", body: "Initial check logged." }),
    });
    assert.equal(commentRes.res.status, 201);
    assert.equal(commentRes.body.packet.comments.length, 1);
    passed++;

    // 7. Spoofed PDF rejected & valid .txt accepted + duplicate detection
    const fakePdfForm = new FormData();
    fakePdfForm.append("file", new Blob(["not a real pdf"], { type: "application/pdf" }), "spoof.pdf");
    const spoofRes = await fetch(`${BASE}/api/packets/${createdPacketId}/attachments`, {
      method: "POST",
      body: fakePdfForm,
    });
    assert.equal(spoofRes.status, 400);

    const noteContent = "Permit Number: BP-2026-001\nProject: Test Array 1\nDate: 2026-01-15";
    const validForm1 = new FormData();
    validForm1.append("file", new Blob([noteContent], { type: "text/plain" }), "note_v1.txt");
    const up1 = await fetch(`${BASE}/api/packets/${createdPacketId}/attachments`, {
      method: "POST",
      body: validForm1,
    });
    assert.equal(up1.status, 201);

    const validForm2 = new FormData();
    validForm2.append("file", new Blob([noteContent], { type: "text/plain" }), "note_dup.txt");
    const up2 = await fetch(`${BASE}/api/packets/${createdPacketId}/attachments`, {
      method: "POST",
      body: validForm2,
    });
    assert.equal(up2.status, 201);
    const up2Body = await up2.json();
    const lastDoc = up2Body.packet.documents[up2Body.packet.documents.length - 1];
    assert.ok(lastDoc.duplicate_of_id);
    assert.equal(lastDoc.version, 2);
    passed++;

    // 8. Export JSON, GeoJSON, ZIP + re-import roundtrip + Zip Slip rejection
    const jsonExp = await fetch(`${BASE}/api/packets/${createdPacketId}/export/json`);
    assert.equal(jsonExp.status, 200);
    const geoExp = await fetch(`${BASE}/api/packets/${createdPacketId}/export/geojson`);
    assert.equal(geoExp.status, 200);
    const zipExp = await fetch(`${BASE}/api/packets/${createdPacketId}/export/zip`);
    assert.equal(zipExp.status, 200);
    const zipBytes = new Uint8Array(await zipExp.arrayBuffer());

    const importForm = new FormData();
    importForm.append("file", new Blob([zipBytes], { type: "application/zip" }), "roundtrip.ppk.zip");
    const impRes = await fetch(`${BASE}/api/import`, { method: "POST", body: importForm });
    assert.equal(impRes.status, 201);
    const impBody = await impRes.json();
    importedPacketId = impBody.packet.manifest.packet_id;

    const malZip = new JSZip();
    malZip.file("../evil.txt", "blocked");
    malZip.file("manifest.json", JSON.stringify(draft));
    const malBytes = await malZip.generateAsync({ type: "uint8array" });
    const malForm = new FormData();
    malForm.append("file", new Blob([malBytes as BlobPart], { type: "application/zip" }), "malicious.ppk.zip");
    const malRes = await fetch(`${BASE}/api/import`, { method: "POST", body: malForm });
    assert.equal(malRes.status, 400);
    passed++;

    // 9. Deterministic parse & intelligence endpoints
    const intelRes = await jsonRequest("/api/intelligence/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename: "scan.txt", text: noteContent }),
    });
    assert.equal(intelRes.res.status, 200);
    assert.ok(intelRes.body.report.permit_numbers.includes("BP-2026-001"));
    passed++;

    // 10. Honest AI configuration error when GEMINI_API_KEY is unset
    if (!health.body.aiConfigured) {
      const aiRes = await jsonRequest("/api/ai/analyze-document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: "scan.txt", text: noteContent }),
      });
      assert.equal(aiRes.res.status, 503);
      assert.ok(typeof aiRes.body.error === "string" && aiRes.body.error.includes("GEMINI_API_KEY"));
    }
    passed++;

    console.log(`PASS: ${passed}/10 PermitPacket Standard HTTP integration tests passed.`);
  } finally {
    if (createdPacketId) {
      await fetch(`${BASE}/api/packets/${createdPacketId}`, { method: "DELETE" }).catch(() => {});
    }
    if (importedPacketId && importedPacketId !== createdPacketId) {
      await fetch(`${BASE}/api/packets/${importedPacketId}`, { method: "DELETE" }).catch(() => {});
    }
  }
}

run().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
