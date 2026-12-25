/**
 * Real local cryptographic PKI & integrity verification using Node.js node:crypto.
 * - Parses and validates X.509 PEM certificates (subject, issuer, validity window, fingerprint)
 * - Verifies detached digital signatures (RSA, ECDSA, Ed25519) against document bytes or SHA-256
 * - Computes canonical packet SHA-256 integrity seals to detect post-submission tampering
 *
 * Honesty guarantee: Self-signed or unchained certificates are explicitly reported as
 * `untrusted_chain` / `pending_pki_verification` unless verified against a provided CA cert.
 */

import crypto from "node:crypto";
import type { PermitPacket } from "../src/permitpacket/index";

export interface CertificateInspection {
  valid_format: boolean;
  subject: string;
  issuer: string;
  serial_number: string;
  fingerprint_sha256: string;
  valid_from: string;
  valid_to: string;
  expired: boolean;
  not_yet_valid: boolean;
  self_issued: boolean;
  chain_verified: boolean;
  trust_status: "ca_verified" | "expired" | "not_yet_valid" | "untrusted_chain" | "invalid_cert";
  notes: string[];
}

export interface SignatureVerificationReport {
  certificate: CertificateInspection;
  signature_valid: boolean | null;
  algorithm: string | null;
  verification_status:
    | "provider_verified"
    | "pending_pki_verification"
    | "unverified_record";
  summary: string;
}

export interface PacketIntegritySeal {
  packet_id: string;
  schema_version: string;
  manifest_sha256: string;
  document_checksums_count: number;
  attachment_checksums_count: number;
  computed_at: string;
}

export function inspectX509Certificate(certPem: string, caPem?: string): CertificateInspection {
  const notes: string[] = [];
  if (!certPem || typeof certPem !== "string" || !certPem.includes("BEGIN CERTIFICATE")) {
    return {
      valid_format: false,
      subject: "",
      issuer: "",
      serial_number: "",
      fingerprint_sha256: "",
      valid_from: "",
      valid_to: "",
      expired: false,
      not_yet_valid: false,
      self_issued: false,
      chain_verified: false,
      trust_status: "invalid_cert",
      notes: ["Input is not a PEM-encoded X.509 certificate."],
    };
  }

  let cert: crypto.X509Certificate;
  try {
    cert = new crypto.X509Certificate(certPem);
  } catch (err) {
    return {
      valid_format: false,
      subject: "",
      issuer: "",
      serial_number: "",
      fingerprint_sha256: "",
      valid_from: "",
      valid_to: "",
      expired: false,
      not_yet_valid: false,
      self_issued: false,
      chain_verified: false,
      trust_status: "invalid_cert",
      notes: [`Failed to parse X.509 certificate: ${err instanceof Error ? err.message : "invalid format"}`],
    };
  }

  const now = Date.now();
  const validFromMs = Date.parse(cert.validFrom);
  const validToMs = Date.parse(cert.validTo);
  const notYetValid = Number.isFinite(validFromMs) && now < validFromMs;
  const expired = Number.isFinite(validToMs) && now > validToMs;
  const selfIssued = cert.subject === cert.issuer;

  if (expired) notes.push(`Certificate expired on ${cert.validTo}.`);
  if (notYetValid) notes.push(`Certificate is not valid until ${cert.validFrom}.`);
  if (selfIssued) notes.push("Certificate is self-issued (subject equals issuer).");

  let chainVerified = false;
  const trustedCaPem = caPem?.trim() || process.env.PKI_TRUSTED_CA_PEM?.trim() || "";
  if (trustedCaPem && trustedCaPem.includes("BEGIN CERTIFICATE")) {
    try {
      const caCert = new crypto.X509Certificate(trustedCaPem);
      chainVerified = cert.checkIssued(caCert) && cert.verify(caCert.publicKey);
      if (chainVerified) {
        notes.push("Certificate signature verified against supplied CA certificate.");
      } else {
        notes.push("Certificate did not verify against supplied CA certificate.");
      }
    } catch {
      notes.push("Supplied CA certificate could not be parsed for chain verification.");
    }
  } else {
    notes.push("No trusted CA certificate supplied (set PKI_TRUSTED_CA_PEM or pass ca_pem to verify chain).");
  }

  let trustStatus: CertificateInspection["trust_status"] = "untrusted_chain";
  if (expired) trustStatus = "expired";
  else if (notYetValid) trustStatus = "not_yet_valid";
  else if (chainVerified) trustStatus = "ca_verified";

  return {
    valid_format: true,
    subject: cert.subject,
    issuer: cert.issuer,
    serial_number: cert.serialNumber,
    fingerprint_sha256: cert.fingerprint256,
    valid_from: cert.validFrom,
    valid_to: cert.validTo,
    expired,
    not_yet_valid: notYetValid,
    self_issued: selfIssued,
    chain_verified: chainVerified,
    trust_status: trustStatus,
    notes,
  };
}

export function verifyDetachedSignature(params: {
  certPem: string;
  dataText?: string;
  dataBase64?: string;
  signatureBase64?: string;
  caPem?: string;
}): SignatureVerificationReport {
  const certInfo = inspectX509Certificate(params.certPem, params.caPem);
  if (!certInfo.valid_format) {
    return {
      certificate: certInfo,
      signature_valid: false,
      algorithm: null,
      verification_status: "unverified_record",
      summary: "Invalid X.509 certificate PEM.",
    };
  }

  if (!params.signatureBase64?.trim() || (!params.dataText && !params.dataBase64)) {
    return {
      certificate: certInfo,
      signature_valid: null,
      algorithm: null,
      verification_status: "pending_pki_verification",
      summary: "Certificate inspected; provide payload bytes and signature_base64 to verify detached signature.",
    };
  }

  try {
    const cert = new crypto.X509Certificate(params.certPem);
    const dataBuf = params.dataBase64
      ? Buffer.from(params.dataBase64, "base64")
      : Buffer.from(params.dataText || "", "utf-8");
    const sigBuf = Buffer.from(params.signatureBase64.trim(), "base64");
    const keyType = cert.publicKey.asymmetricKeyType ?? "unknown";

    // Ed25519 uses null digest; RSA/ECDSA use SHA-256
    const isEd = keyType === "ed25519" || keyType === "ed448";
    const valid = crypto.verify(isEd ? null : "sha256", dataBuf, cert.publicKey, sigBuf);

    const status: SignatureVerificationReport["verification_status"] =
      valid && certInfo.trust_status === "ca_verified"
        ? "provider_verified"
        : valid
        ? "pending_pki_verification"
        : "unverified_record";

    const summary = !valid
      ? "Cryptographic signature verification FAILED against the provided data and certificate public key."
      : certInfo.trust_status === "ca_verified"
      ? "Signature valid and certificate chain verified against trusted CA."
      : "Signature mathematically matches the certificate public key, but certificate trust chain is not verified (or expired).";

    return {
      certificate: certInfo,
      signature_valid: valid,
      algorithm: isEd ? keyType.toUpperCase() : `${keyType.toUpperCase()}-SHA256`,
      verification_status: status,
      summary,
    };
  } catch (err) {
    return {
      certificate: certInfo,
      signature_valid: false,
      algorithm: null,
      verification_status: "unverified_record",
      summary: `Signature verification error: ${err instanceof Error ? err.message : "unknown error"}`,
    };
  }
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      out[key] = canonicalize((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

export function computePacketIntegritySeal(packet: PermitPacket): PacketIntegritySeal {
  const canonicalPayload = {
    manifest: packet.manifest,
    project: packet.project,
    applicants: packet.applicants,
    processes: packet.processes,
    documents: packet.documents.map((d) => ({
      id: d.id,
      title: d.title,
      document_type: d.document_type,
      checksum_sha256: d.checksum_sha256,
      version: d.version ?? 1,
    })),
    attachments: packet.attachments.map((a) => ({
      id: a.id,
      stored_path: a.stored_path,
      checksum_sha256: a.checksum_sha256,
      size_bytes: a.size_bytes,
    })),
    signatures: packet.signatures,
  };
  const hash = crypto
    .createHash("sha256")
    .update(JSON.stringify(canonicalize(canonicalPayload)))
    .digest("hex");

  return {
    packet_id: packet.manifest.packet_id,
    schema_version: packet.manifest.schema_version ?? "1.1.0",
    manifest_sha256: hash,
    document_checksums_count: packet.documents.filter((d) => Boolean(d.checksum_sha256)).length,
    attachment_checksums_count: packet.attachments.filter((a) => Boolean(a.checksum_sha256)).length,
    computed_at: new Date().toISOString(),
  };
}
