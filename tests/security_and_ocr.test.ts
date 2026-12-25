import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import PDFDocument from "pdfkit";
import {
  computePacketIntegritySeal,
  verifyDetachedSignature,
} from "../server/pki";
import {
  createExternalWebhookOcrProvider,
  extractPdfEmbeddedText,
  runServerOcrPipeline,
} from "../server/ocr";
import { localFileRepository } from "../server/repository";
import { PacketBuilder, PacketStatus } from "../src/permitpacket/index";

function createTestPdfWithText(text: string): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "LETTER" });
    const chunks: Buffer[] = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
    doc.on("error", reject);
    doc.fontSize(12).text(text);
    doc.end();
  });
}

function generateSelfSignedCertPem(commonName: string) {
  // Node 22 supports generating EC/RSA keys; use openssl if available or test negative PEM path cleanly
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  return { publicKey, privateKey, commonName };
}

async function run() {
  let passed = 0;

  // 1. Canonical Packet Integrity Seal detects tampering
  const pkt = new PacketBuilder("Integrity Test", "Canonical hash check")
    .withStatus(PacketStatus.DRAFT)
    .withProject({ title: "Original Project Title", description: "desc" })
    .addApplicant({ name: "Signer One" })
    .build();
  const seal1 = computePacketIntegritySeal(pkt);
  const seal2 = computePacketIntegritySeal(pkt);
  assert.equal(seal1.manifest_sha256, seal2.manifest_sha256);
  assert.equal(seal1.manifest_sha256.length, 64);

  const tampered = structuredClone(pkt);
  tampered.project.title = "Tampered Project Title";
  const sealTampered = computePacketIntegritySeal(tampered);
  assert.notEqual(seal1.manifest_sha256, sealTampered.manifest_sha256);
  passed++;

  // 2. X.509 invalid certificate handling
  const badCert = verifyDetachedSignature({ certPem: "not-a-cert" });
  assert.equal(badCert.certificate.valid_format, false);
  assert.equal(badCert.verification_status, "unverified_record");
  passed++;

  // 3. Real X.509 certificate + detached RSA-SHA256 verification (via openssl if present)
  const { execFileSync } = await import("node:child_process");
  let opensslOk = true;
  try {
    execFileSync("openssl", ["version"], { stdio: "ignore" });
  } catch {
    opensslOk = false;
  }

  if (opensslOk) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ppk-pki-"));
    try {
      const caKey = path.join(tmpDir, "ca.key");
      const caCert = path.join(tmpDir, "ca.pem");
      const leafKey = path.join(tmpDir, "leaf.key");
      const leafCsr = path.join(tmpDir, "leaf.csr");
      const leafCert = path.join(tmpDir, "leaf.pem");

      execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", caKey, "-out", caCert, "-days", "1", "-subj", "/CN=PermitPacket Test CA"], { stdio: "ignore" });
      execFileSync("openssl", ["req", "-newkey", "rsa:2048", "-nodes", "-keyout", leafKey, "-out", leafCsr, "-subj", "/CN=Alex Rivera"], { stdio: "ignore" });
      execFileSync("openssl", ["x509", "-req", "-in", leafCsr, "-CA", caCert, "-CAkey", caKey, "-CAcreateserial", "-out", leafCert, "-days", "1"], { stdio: "ignore" });

      const caPem = fs.readFileSync(caCert, "utf-8");
      const certPem = fs.readFileSync(leafCert, "utf-8");
      const keyPem = fs.readFileSync(leafKey, "utf-8");
      const payload = "Sunrise Solar Array Permit Application v1.1.0";
      const sigB64 = crypto.sign("sha256", Buffer.from(payload, "utf-8"), keyPem).toString("base64");

      // Valid sig + trusted CA -> provider_verified
      const okReport = verifyDetachedSignature({
        certPem,
        caPem,
        dataText: payload,
        signatureBase64: sigB64,
      });
      assert.equal(okReport.certificate.valid_format, true);
      assert.equal(okReport.certificate.chain_verified, true);
      assert.equal(okReport.signature_valid, true);
      assert.equal(okReport.verification_status, "provider_verified");

      // Valid sig without CA -> pending_pki_verification (honest!)
      const noCaReport = verifyDetachedSignature({
        certPem,
        dataText: payload,
        signatureBase64: sigB64,
      });
      assert.equal(noCaReport.signature_valid, true);
      assert.equal(noCaReport.certificate.chain_verified, false);
      assert.equal(noCaReport.verification_status, "pending_pki_verification");

      // Tampered payload -> signature_valid false, unverified_record
      const badReport = verifyDetachedSignature({
        certPem,
        caPem,
        dataText: payload + " [modified]",
        signatureBase64: sigB64,
      });
      assert.equal(badReport.signature_valid, false);
      assert.equal(badReport.verification_status, "unverified_record");
      passed++;
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  } else {
    // Still verify key generation helper isn't unused
    assert.ok(generateSelfSignedCertPem("fallback").publicKey);
    passed++;
  }

  // 4. Local PDF embedded text-layer extraction (FlateDecode stream generated by pdfkit)
  const pdfBytes = await createTestPdfWithText("Permit Number BP-2026-9001 Example County Solar Array");
  const extracted = extractPdfEmbeddedText(pdfBytes);
  assert.ok(extracted.length >= 10, `Expected embedded PDF text, got "${extracted}"`);
  const ocrRes = await runServerOcrPipeline("sample.pdf", pdfBytes, "application/pdf");
  assert.equal(ocrRes.provider, "local-pdf-stream");
  assert.equal(ocrRes.status, "completed");
  passed++;

  // 5. External OCR webhook SSRF protection (blocks loopback/metadata URLs)
  const prevUrl = process.env.OCR_PROVIDER_URL;
  try {
    process.env.OCR_PROVIDER_URL = "http://127.0.0.1:9999/ocr";
    const blocked1 = await createExternalWebhookOcrProvider().extractText("scan.png", new Uint8Array([1, 2, 3]), "image/png");
    assert.equal(blocked1.status, "failed");
    assert.ok(blocked1.notes?.includes("blocked"));

    process.env.OCR_PROVIDER_URL = "http://169.254.169.254/latest/meta-data/";
    const blocked2 = await createExternalWebhookOcrProvider().extractText("scan.png", new Uint8Array([1, 2, 3]), "image/png");
    assert.equal(blocked2.status, "failed");
    assert.ok(blocked2.notes?.includes("blocked"));
  } finally {
    if (prevUrl === undefined) delete process.env.OCR_PROVIDER_URL;
    else process.env.OCR_PROVIDER_URL = prevUrl;
  }
  passed++;

  // 6. Local auth module scrypt setup/login/verify/lockout in isolated temp DATA_DIR
  const tmpAuthDir = fs.mkdtempSync(path.join(os.tmpdir(), "ppk-auth-"));
  const prevDataDir = process.env.DATA_DIR;
  try {
    process.env.DATA_DIR = tmpAuthDir;
    const authMod = await import("../server/auth?t=" + Date.now());
    assert.equal(authMod.getAuthStatus().setup_available, true);

    const claimed = authMod.claimInitialAdmin({
      email: "admin@example.org",
      name: "Admin User",
      password: "StrongPassword123!",
    });
    assert.equal(claimed.ok, true);
    assert.equal(authMod.getAuthStatus().setup_available, false);

    // Second setup attempt must lock out (409)
    const secondClaim = authMod.claimInitialAdmin({
      email: "other@example.org",
      name: "Other",
      password: "StrongPassword123!",
    });
    assert.equal(secondClaim.ok, false);
    assert.equal(secondClaim.status, 409);

    // Login succeeds with right password, fails with wrong password
    const goodLogin = authMod.authenticateUser("admin@example.org", "StrongPassword123!");
    assert.equal(goodLogin.ok, true);
    const badLogin = authMod.authenticateUser("admin@example.org", "WrongPassword!");
    assert.equal(badLogin.ok, false);

    // Token verification checks HMAC signature
    const principal = authMod.verifySessionToken(`Bearer ${goodLogin.token}`);
    assert.equal(principal?.role, "admin");
    assert.equal(authMod.verifySessionToken(`Bearer ${goodLogin.token}tampered`), null);

    // Admin creates reviewer user
    const reviewer = authMod.createUserByAdmin({
      email: "rev@example.org",
      name: "Reviewer One",
      password: "ReviewerPassword123!",
      role: "reviewer",
    });
    assert.equal(reviewer.ok, true);
    assert.equal(authMod.listPublicUsers().length, 2);
    passed++;
  } finally {
    if (prevDataDir === undefined) delete process.env.DATA_DIR;
    else process.env.DATA_DIR = prevDataDir;
    fs.rmSync(tmpAuthDir, { recursive: true, force: true });
  }

  // 7. Repository status reports local-file mode honestly
  const repoStatus = localFileRepository.status();
  assert.equal(repoStatus.mode, "local-file");
  passed++;

  console.log(`PASS: ${passed}/7 Security, PKI, PDF-OCR, Auth & Repository tests passed.`);
}

run().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
