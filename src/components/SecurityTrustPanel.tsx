import React, { useEffect, useState } from "react";
import { FileDown, KeyRound, ShieldCheck } from "lucide-react";
import type { PermitPacket } from "../permitpacket/index";

interface IntegritySeal {
  packet_id: string;
  schema_version: string;
  manifest_sha256: string;
  document_checksums_count: number;
  attachment_checksums_count: number;
  computed_at: string;
}

interface VerifyReport {
  certificate: {
    valid_format: boolean;
    subject: string;
    issuer: string;
    serial_number: string;
    fingerprint_sha256: string;
    valid_from: string;
    valid_to: string;
    trust_status: string;
    notes: string[];
  };
  signature_valid: boolean | null;
  algorithm: string | null;
  verification_status: string;
  summary: string;
}

interface SecurityTrustPanelProps {
  packet: PermitPacket;
  onPacketUpdated?: (packet: PermitPacket) => void;
}

export function SecurityTrustPanel({ packet, onPacketUpdated }: SecurityTrustPanelProps) {
  const [seal, setSeal] = useState<IntegritySeal | null>(null);
  const [sealError, setSealError] = useState<string | null>(null);
  const [certPem, setCertPem] = useState("");
  const [caPem, setCaPem] = useState("");
  const [dataText, setDataText] = useState("");
  const [sigB64, setSigB64] = useState("");
  const [targetSigId, setTargetSigId] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifyReport, setVerifyReport] = useState<VerifyReport | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setSealError(null);
    fetch(`/api/packets/${encodeURIComponent(packet.manifest.packet_id)}/integrity`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data) => {
        if (!cancelled && data?.seal) setSeal(data.seal);
      })
      .catch((err) => {
        if (!cancelled) setSealError(err instanceof Error ? err.message : "Failed to compute seal");
      });
    return () => {
      cancelled = true;
    };
  }, [packet.manifest.packet_id, packet.manifest.updated_at]);

  async function handleVerify() {
    if (!certPem.trim()) return;
    setVerifying(true);
    setVerifyError(null);
    setVerifyReport(null);
    try {
      const res = await fetch("/api/pki/verify-signature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cert_pem: certPem,
          ca_pem: caPem.trim() || undefined,
          data_text: dataText || undefined,
          signature_base64: sigB64.trim() || undefined,
          packet_id: targetSigId ? packet.manifest.packet_id : undefined,
          signature_id: targetSigId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVerifyError(data?.error || "Verification request failed");
      } else {
        setVerifyReport(data.report);
        if (targetSigId && onPacketUpdated) {
          const refreshed = await fetch(`/api/packets/${encodeURIComponent(packet.manifest.packet_id)}`);
          if (refreshed.ok) {
            const pData = await refreshed.json();
            if (pData?.packet) onPacketUpdated(pData.packet);
          }
        }
      }
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : "Network error");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="pt-6 border-t border-[#252F3D] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#C8A96B]" />
          <h3 className="text-sm font-medium text-[#F4F3EF]">Cryptographic Integrity Seal</h3>
        </div>
        <a
          href="/api/analytics/export/pdf"
          className="inline-flex items-center gap-1.5 text-xs text-[#C8A96B] hover:text-[#DFC48C]"
        >
          <FileDown className="w-3.5 h-3.5" />
          Portfolio PDF Report
        </a>
      </div>

      {seal ? (
        <div className="rounded-[12px] bg-[#030509] border border-[#252F3D] p-4 space-y-1.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[#AAB7C8]">
            <span>Canonical Manifest SHA-256</span>
            <span className="tabular-nums text-[#929CAB]">
              {seal.document_checksums_count} doc checksum(s) · {seal.attachment_checksums_count} attachment checksum(s)
            </span>
          </div>
          <p className="font-mono-code text-[#C8A96B] break-all">{seal.manifest_sha256}</p>
        </div>
      ) : sealError ? (
        <p className="text-xs text-rose-400">Could not load integrity seal: {sealError}</p>
      ) : (
        <p className="text-xs text-[#8A9BB5]">Computing SHA-256 integrity seal…</p>
      )}

      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#8AB4E8]" />
          <h4 className="text-sm font-medium text-[#F4F3EF]">X.509 Certificate &amp; Detached Signature Verifier</h4>
        </div>
        <p className="text-xs text-[#AAB7C8]">
          Inspects PEM X.509 certificates and verifies RSA/ECDSA/Ed25519 signatures locally via Node.js crypto.
          Certificates are labeled <span className="font-mono-code text-[#D9BD82]">pending_pki_verification</span> unless validated against a supplied CA certificate.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea
            rows={4}
            placeholder="Paste signer X.509 certificate PEM (-----BEGIN CERTIFICATE-----)"
            value={certPem}
            onChange={(e) => setCertPem(e.target.value)}
            className="px-3 py-2 text-xs font-mono-code rounded bg-[#030509] border border-[#243352] text-[#D9E0E8]"
          />
          <textarea
            rows={4}
            placeholder="Optional trusted CA certificate PEM (for chain verification)"
            value={caPem}
            onChange={(e) => setCaPem(e.target.value)}
            className="px-3 py-2 text-xs font-mono-code rounded bg-[#030509] border border-[#243352] text-[#D9E0E8]"
          />
          <input
            type="text"
            placeholder="Optional signed payload text"
            value={dataText}
            onChange={(e) => setDataText(e.target.value)}
            className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352] text-[#D9E0E8]"
          />
          <input
            type="text"
            placeholder="Optional detached signature (Base64)"
            value={sigB64}
            onChange={(e) => setSigB64(e.target.value)}
            className="px-3 py-2 text-xs font-mono-code rounded bg-[#030509] border border-[#243352] text-[#D9E0E8]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={targetSigId}
            onChange={(e) => setTargetSigId(e.target.value)}
            className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352] text-[#D9E0E8]"
          >
            <option value="">Inspect only (do not modify packet)</option>
            {packet.signatures.map((s) => (
              <option key={s.id} value={s.id}>
                Update {s.id} — {s.signer_name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={verifying || !certPem.trim()}
            onClick={handleVerify}
            className="px-4 py-2 text-xs font-medium rounded bg-[#315D91] hover:bg-[#3A6BA6] disabled:opacity-50 text-white cursor-pointer"
          >
            {verifying ? "Verifying…" : "Verify Certificate / Signature"}
          </button>
        </div>

        {verifyError && <p className="text-xs text-rose-400">{verifyError}</p>}

        {verifyReport && (
          <div className="rounded bg-[#030509] border border-[#1E2B46] p-3.5 space-y-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-code text-[#C8A96B]">{verifyReport.verification_status}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#8AB4E8]">{verifyReport.certificate.trust_status}</span>
              {verifyReport.algorithm && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-code text-[#AAB7C8]">{verifyReport.algorithm}</span>
                </>
              )}
            </div>
            <p className="text-[#F4F3EF]">{verifyReport.summary}</p>
            {verifyReport.certificate.valid_format && (
              <div className="space-y-0.5 text-[#AAB7C8] font-mono-code text-[11px]">
                <p>Subject: {verifyReport.certificate.subject}</p>
                <p>Issuer: {verifyReport.certificate.issuer}</p>
                <p>Valid: {verifyReport.certificate.valid_from} → {verifyReport.certificate.valid_to}</p>
                <p className="break-all">SHA-256: {verifyReport.certificate.fingerprint_sha256}</p>
              </div>
            )}
            {verifyReport.certificate.notes.length > 0 && (
              <ul className="list-disc pl-4 text-[#8A9BB5] space-y-0.5">
                {verifyReport.certificate.notes.map((n, idx) => (
                  <li key={idx}>{n}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
