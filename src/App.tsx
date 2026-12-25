import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileArchive,
  FileJson,
  FileSearch,
  FileText,
  Info,
  Layers,
  Paperclip,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  DocumentType,
  type ExtractedFileInfo,
  newId,
  PacketBuilder,
  PacketStatus,
  type PermitPacket,
  SignatureType,
  type ValidationIssue,
  type ValidationResult,
} from "./permitpacket";

interface PacketSummary {
  packet_id: string;
  title: string;
  status: PacketStatus;
  jurisdiction: string | null;
  permit_type: string | null;
  project_title: string;
  updated_at: string;
  counts: {
    applicants: number;
    processes: number;
    documents: number;
    attachments: number;
    signatures: number;
  };
  validation: {
    valid: boolean;
    errors: number;
    warnings: number;
  };
}

type ActiveTab =
  | "overview"
  | "entities"
  | "documents"
  | "signatures"
  | "validation"
  | "ceq"
  | "manifest"
  | "extractor";

const STATUS_OPTIONS = Object.values(PacketStatus);
const DOC_TYPE_OPTIONS = Object.values(DocumentType);
const SIG_TYPE_OPTIONS = Object.values(SignatureType);

function formatLabel(value: string): string {
  return value.replace(/_/g, " ");
}

function statusClasses(status: string): string {
  switch (status) {
    case "submitted":
    case "under_review":
      return "text-[#9DC2F0] bg-[#315D91]/25 border-[#315D91]/60";
    case "approved":
      return "text-emerald-300 bg-emerald-950/50 border-emerald-700/50";
    case "denied":
      return "text-rose-300 bg-rose-950/50 border-rose-700/50";
    case "additional_info_required":
      return "text-[#E6CC92] bg-[#C8A96B]/20 border-[#C8A96B]/50";
    default:
      return "text-[#D9E0E8] bg-[#131C30] border-[#263554]";
  }
}

function issueIcon(level: ValidationIssue["level"]) {
  if (level === "error") return <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />;
  if (level === "warning") return <AlertTriangle className="w-4 h-4 text-[#C8A96B] shrink-0" />;
  return <Info className="w-4 h-4 text-[#6FA0DB] shrink-0" />;
}

export default function App() {
  const [summaries, setSummaries] = useState<PacketSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [packet, setPacket] = useState<PermitPacket | null>(null);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [ceqView, setCeqView] = useState<Record<string, unknown> | null>(null);
  const [tab, setTab] = useState<ActiveTab>("overview");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Create modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newProjectTitle, setNewProjectTitle] = useState("");
  const [newProjectDesc, setNewProjectDesc] = useState("");
  const [newApplicant, setNewApplicant] = useState("");
  const [newJurisdiction, setNewJurisdiction] = useState("");

  // Entity inline forms
  const [appForm, setAppForm] = useState({ name: "", organization: "", email: "", phone: "", role: "applicant" });
  const [procForm, setProcForm] = useState({ process_type: "", process_family: "", lead_agency: "", status: "initiated" });
  const [docForm, setDocForm] = useState<{
    title: string;
    document_type: DocumentType;
    file_name: string;
    is_scanned: boolean;
    description: string;
    keywords: string;
  }>({
    title: "",
    document_type: DocumentType.SITE_PLAN,
    file_name: "",
    is_scanned: false,
    description: "",
    keywords: "",
  });
  const [sigForm, setSigForm] = useState<{
    signer_name: string;
    signer_role: string;
    signature_type: SignatureType;
    notes: string;
  }>({
    signer_name: "",
    signer_role: "",
    signature_type: SignatureType.ELECTRONIC,
    notes: "",
  });
  const [noteInput, setNoteInput] = useState("");

  // Attachment upload
  const [attTitle, setAttTitle] = useState("");
  const [attType, setAttType] = useState<DocumentType>(DocumentType.APPLICATION_FORM);
  const [attScanned, setAttScanned] = useState(true);
  const [attPrimary, setAttPrimary] = useState(false);
  const attFileRef = useRef<HTMLInputElement>(null);
  const importFileRef = useRef<HTMLInputElement>(null);

  // Standalone extractor
  const [extracted, setExtracted] = useState<ExtractedFileInfo | null>(null);
  const extractorFileRef = useRef<HTMLInputElement>(null);

  const flash = useCallback((kind: "ok" | "error", text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  }, []);

  const loadSummaries = useCallback(async () => {
    const res = await fetch("/api/packets");
    if (!res.ok) throw new Error("Failed to load packets");
    const data = (await res.json()) as { packets: PacketSummary[] };
    setSummaries(data.packets);
    return data.packets;
  }, []);

  const loadPacket = useCallback(async (id: string) => {
    const res = await fetch(`/api/packets/${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error("Packet not found");
    const data = (await res.json()) as {
      packet: PermitPacket;
      validation: ValidationResult;
      ceqView: Record<string, unknown>;
    };
    setActiveId(id);
    setPacket(data.packet);
    setValidation(data.validation);
    setCeqView(data.ceqView);
    setDirty(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await loadSummaries();
        if (!cancelled && list.length > 0) {
          await loadPacket(list[0].packet_id);
        }
      } catch (err) {
        if (!cancelled) flash("error", err instanceof Error ? err.message : "Failed to initialize");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadPacket, loadSummaries, flash]);

  const mutatePacket = useCallback((updater: (draft: PermitPacket) => PermitPacket) => {
    setPacket((prev) => {
      if (!prev) return prev;
      const next = updater(structuredClone(prev));
      setDirty(true);
      return next;
    });
  }, []);

  const handleSave = async () => {
    if (!packet) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/packets/${encodeURIComponent(packet.manifest.packet_id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(packet),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Save failed");
      const data = await res.json();
      setPacket(data.packet);
      setValidation(data.validation);
      setCeqView(data.ceqView);
      setDirty(false);
      await loadSummaries();
      flash("ok", "Packet saved and re-validated.");
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePacket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newProjectTitle.trim() || !newApplicant.trim()) {
      flash("error", "Packet title, project title, and applicant name are required.");
      return;
    }
    setBusy(true);
    try {
      const built = new PacketBuilder(newTitle.trim(), "")
        .withJurisdiction(newJurisdiction.trim())
        .withStatus(PacketStatus.DRAFT)
        .withProject({
          title: newProjectTitle.trim(),
          description: newProjectDesc.trim() || "Permit application project description.",
        })
        .addApplicant({ name: newApplicant.trim(), role: "applicant" })
        .build();

      const res = await fetch("/api/packets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(built),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Creation failed");
      const data = await res.json();
      await loadSummaries();
      setActiveId(data.packet.manifest.packet_id);
      setPacket(data.packet);
      setValidation(data.validation);
      setCeqView(data.ceqView);
      setDirty(false);
      setShowNewModal(false);
      setNewTitle("");
      setNewProjectTitle("");
      setNewProjectDesc("");
      setNewApplicant("");
      setNewJurisdiction("");
      setTab("overview");
      flash("ok", `Created ${data.packet.manifest.packet_id}`);
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Creation failed");
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePacket = async (id: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/packets/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      const list = await loadSummaries();
      if (activeId === id) {
        if (list.length > 0) {
          await loadPacket(list[0].packet_id);
        } else {
          setActiveId(null);
          setPacket(null);
          setValidation(null);
          setCeqView(null);
        }
      }
      flash("ok", `Removed packet ${id}`);
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  };

  const handleResetDemo = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      if (!res.ok) throw new Error("Reset failed");
      const data = await res.json();
      await loadSummaries();
      setActiveId(data.packet.manifest.packet_id);
      setPacket(data.packet);
      setValidation(data.validation);
      setCeqView(data.ceqView);
      setDirty(false);
      flash("ok", "Sunrise Solar demo packet restored.");
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Reset failed");
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/import", { method: "POST", body: formData });
      if (!res.ok) throw new Error((await res.json()).error || "Import failed");
      const data = await res.json();
      await loadSummaries();
      setActiveId(data.packet.manifest.packet_id);
      setPacket(data.packet);
      setValidation(data.validation);
      setCeqView(data.ceqView);
      setDirty(false);
      flash("ok", `Imported ${data.packet.manifest.packet_id}`);
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Import failed");
    } finally {
      setBusy(false);
      if (importFileRef.current) importFileRef.current.value = "";
    }
  };

  const handleAttachFile = async (e: React.FormEvent) => {
    e.preventDefault();
    const file = attFileRef.current?.files?.[0];
    if (!packet || !file) {
      flash("error", "Choose a file to attach.");
      return;
    }
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("document_title", attTitle.trim() || file.name);
      formData.append("document_type", attType);
      formData.append("is_scanned", String(attScanned));
      formData.append("is_primary", String(attPrimary));

      const res = await fetch(
        `/api/packets/${encodeURIComponent(packet.manifest.packet_id)}/attachments`,
        { method: "POST", body: formData }
      );
      if (!res.ok) throw new Error((await res.json()).error || "Upload failed");
      const data = await res.json();
      setPacket(data.packet);
      setValidation(data.validation);
      setCeqView(data.ceqView);
      setDirty(false);
      setAttTitle("");
      if (attFileRef.current) attFileRef.current.value = "";
      await loadSummaries();
      flash("ok", `Attached ${file.name} (SHA-256 computed).`);
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const handleInspectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/extract", { method: "POST", body: formData });
      if (!res.ok) throw new Error((await res.json()).error || "Extraction failed");
      const data = (await res.json()) as { info: ExtractedFileInfo };
      setExtracted(data.info);
      flash("ok", `Inspected ${data.info.filename}`);
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Extraction failed");
    } finally {
      setBusy(false);
      if (extractorFileRef.current) extractorFileRef.current.value = "";
    }
  };

  const handleCopy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 2000);
  };

  const tabs: { id: ActiveTab; label: string; icon: React.ReactNode; badge?: string | number }[] = [
    { id: "overview", label: "Overview", icon: <Layers className="w-4 h-4" /> },
    {
      id: "entities",
      label: "Applicants & Processes",
      icon: <Users className="w-4 h-4" />,
      badge: packet ? packet.applicants.length + packet.processes.length : undefined,
    },
    {
      id: "documents",
      label: "Documents & Scans",
      icon: <Paperclip className="w-4 h-4" />,
      badge: packet ? packet.documents.length : undefined,
    },
    {
      id: "signatures",
      label: "Signatures",
      icon: <ShieldCheck className="w-4 h-4" />,
      badge: packet ? packet.signatures.length : undefined,
    },
    {
      id: "validation",
      label: "Validation",
      icon: <CheckCircle2 className="w-4 h-4" />,
      badge: validation ? validation.issues.length : undefined,
    },
    { id: "ceq", label: "CEQ View", icon: <FileJson className="w-4 h-4" /> },
    { id: "manifest", label: "Manifest JSON", icon: <FileText className="w-4 h-4" /> },
    { id: "extractor", label: "Extractor", icon: <FileSearch className="w-4 h-4" /> },
  ];

  const errorCount = validation?.issues.filter((i) => i.level === "error").length ?? 0;
  const warningCount = validation?.issues.filter((i) => i.level === "warning").length ?? 0;

  return (
    <div className="min-h-screen bg-[#030509] text-[#F4F3EF] flex flex-col">
      {/* Header */}
      <header className="border-b border-[#1E2A44] bg-[#080F1D]/95 sticky top-0 z-20 backdrop-blur">
        <div className="max-w-[1440px] mx-auto px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-baseline gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-[0.06em] text-[#F4F3EF] leading-none">
                PERMITPACKET STANDARD
              </h1>
              <p className="mt-1 text-xs flex items-center gap-2 text-[#AAB7C8]">
                <span className="font-mono-code tracking-wider uppercase text-[#C8A96B]">
                  Cloud Dynasty
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-serif-accent italic text-sm text-[#D9E0E8]">
                  Beyond Boundaries. Beyond Time.
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <input
              ref={importFileRef}
              type="file"
              accept=".json,.zip"
              onChange={handleImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importFileRef.current?.click()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-[#2A3B5E] bg-[#0D172B] hover:border-[#C8A96B]/60 text-[#D9E0E8] transition cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              Import Packet
            </button>
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#315D91] hover:bg-[#3A6BA6] text-white transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Packet
            </button>
          </div>
        </div>
      </header>

      {/* Notice toast */}
      {notice && (
        <div className="max-w-[1440px] w-full mx-auto px-5 pt-3">
          <div
            className={`px-4 py-2 rounded border text-xs flex items-center justify-between ${
              notice.kind === "ok"
                ? "bg-emerald-950/50 border-emerald-700/60 text-emerald-200"
                : "bg-rose-950/60 border-rose-700/60 text-rose-200"
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="ml-3 opacity-75 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main layout */}
      <div className="max-w-[1440px] w-full mx-auto px-5 py-5 flex-1 grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-5 items-start">
        {/* Sidebar: Packet Library */}
        <aside className="bg-[#080F1D] border border-[#1E2A44] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1E2A44] flex items-center justify-between">
            <h2 className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[#C8A96B]">
              Packets ({summaries.length})
            </h2>
            <button
              type="button"
              onClick={handleResetDemo}
              disabled={busy}
              title="Restore Sunrise Solar demo packet"
              className="inline-flex items-center gap-1 text-[11px] text-[#AAB7C8] hover:text-[#F4F3EF] transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Demo
            </button>
          </div>

          <div className="divide-y divide-[#152038] max-h-[68vh] overflow-y-auto">
            {summaries.length === 0 ? (
              <div className="p-4 text-xs text-[#AAB7C8]">
                No packets loaded. Create a new packet, import a file, or restore the demo.
              </div>
            ) : (
              summaries.map((item) => {
                const isSelected = item.packet_id === activeId;
                return (
                  <div
                    key={item.packet_id}
                    className={`p-3.5 transition cursor-pointer ${
                      isSelected
                        ? "bg-[#111E38] border-l-2 border-l-[#C8A96B]"
                        : "hover:bg-[#0D1629] border-l-2 border-l-transparent"
                    }`}
                    onClick={() => loadPacket(item.packet_id)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono-code text-[11px] text-[#C8A96B]">
                        {item.packet_id}
                      </span>
                      <span
                        className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded border ${statusClasses(
                          item.status
                        )}`}
                      >
                        {formatLabel(item.status)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-[#F4F3EF] leading-snug line-clamp-2">
                      {item.project_title || item.title}
                    </p>
                    <p className="mt-1 text-[11px] text-[#AAB7C8] truncate">
                      {item.jurisdiction || "No jurisdiction"}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between text-[11px]">
                      <span className="font-mono-code text-[#8A9BB5]">
                        {item.counts.documents} doc · {item.counts.attachments} att ·{" "}
                        {item.counts.signatures} sig
                      </span>
                      {item.validation.valid ? (
                        <span className="text-emerald-400 font-mono-code">PASS</span>
                      ) : (
                        <span className="text-rose-400 font-mono-code">
                          {item.validation.errors} ERR
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Main Workspace */}
        <section className="space-y-4 min-w-0">
          {!packet ? (
            <div className="bg-[#080F1D] border border-[#1E2A44] rounded-lg p-12 text-center">
              <p className="font-display text-2xl text-[#D9E0E8]">Select or create a PermitPacket</p>
              <p className="mt-2 text-sm text-[#AAB7C8]">
                Build structured CEQ-compatible permit packets with attached scans and checksums.
              </p>
            </div>
          ) : (
            <>
              {/* Active Packet Banner */}
              <div className="bg-[#080F1D] border border-[#1E2A44] rounded-lg p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono-code text-xs text-[#C8A96B]">
                        {packet.manifest.packet_id}
                      </span>
                      <span
                        className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border ${statusClasses(
                          packet.manifest.status
                        )}`}
                      >
                        {formatLabel(packet.manifest.status)}
                      </span>
                      <span className="text-[11px] font-mono-code text-[#8A9BB5]">
                        v{packet.manifest.standard_version}
                      </span>
                      {dirty && (
                        <span className="text-[11px] font-mono-code text-[#E6CC92]">
                          • unsaved changes
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 font-display text-3xl font-semibold text-[#F4F3EF] leading-tight">
                      {packet.manifest.title}
                    </h2>
                    <p className="mt-1 text-xs text-[#AAB7C8]">
                      {packet.manifest.jurisdiction || "Jurisdiction unspecified"} ·{" "}
                      {packet.manifest.permit_type
                        ? formatLabel(packet.manifest.permit_type)
                        : "Permit type unspecified"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={busy || !dirty}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#C8A96B] hover:bg-[#D7BA7F] text-[#030509] transition cursor-pointer disabled:opacity-40"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save & Validate
                    </button>
                    <a
                      href={`/api/packets/${encodeURIComponent(packet.manifest.packet_id)}/export/json`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-[#2A3B5E] bg-[#0D172B] hover:border-[#C8A96B]/60 text-[#D9E0E8] transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      .json
                    </a>
                    <a
                      href={`/api/packets/${encodeURIComponent(packet.manifest.packet_id)}/export/zip`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-[#315D91] bg-[#315D91]/20 hover:bg-[#315D91]/40 text-[#D9E0E8] transition"
                    >
                      <FileArchive className="w-3.5 h-3.5" />
                      .ppk.zip
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDeletePacket(packet.manifest.packet_id)}
                      disabled={busy}
                      title="Delete packet"
                      className="inline-flex items-center justify-center p-1.5 rounded border border-[#2A3B5E] hover:border-rose-600/70 hover:text-rose-300 text-[#AAB7C8] transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Validation summary strip */}
                {validation && (
                  <div className="mt-4 pt-3.5 border-t border-[#16223B] flex flex-wrap items-center gap-4 text-xs font-mono-code">
                    <span
                      className={validation.valid ? "text-emerald-400" : "text-rose-400"}
                    >
                      Validation: {validation.valid ? "PASS" : "FAIL"}
                    </span>
                    <span className="text-[#8A9BB5]">{errorCount} errors</span>
                    <span className="text-[#8A9BB5]">{warningCount} warnings</span>
                    <span className="text-[#8A9BB5]">
                      {packet.processes.length} processes · {packet.documents.length} docs ·{" "}
                      {packet.attachments.length} attachments · {packet.signatures.length} signatures
                    </span>
                  </div>
                )}
              </div>

              {/* Tabs */}
              <div className="flex flex-wrap gap-1 border-b border-[#1E2A44] pb-1">
                {tabs.map((t) => {
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTab(t.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-t border-b-2 transition cursor-pointer ${
                        active
                          ? "bg-[#0D172B] text-[#F4F3EF] border-[#C8A96B]"
                          : "text-[#AAB7C8] border-transparent hover:text-[#F4F3EF] hover:bg-[#080F1D]"
                      }`}
                    >
                      {t.icon}
                      <span>{t.label}</span>
                      {t.badge !== undefined && (
                        <span className="font-mono-code text-[10px] px-1.5 py-0.2 rounded bg-[#16233E] text-[#D9E0E8]">
                          {t.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Tab Content */}
              <div className="bg-[#080F1D] border border-[#1E2A44] rounded-lg p-5">
                {tab === "overview" && (
                  <div className="space-y-6">
                    <div>
                      <h3 className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[#C8A96B] mb-3">
                        Manifest
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Packet Title</span>
                          <input
                            type="text"
                            value={packet.manifest.title}
                            onChange={(e) =>
                              mutatePacket((d) => {
                                d.manifest.title = e.target.value;
                                return d;
                              })
                            }
                            className="mt-1 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Status</span>
                          <select
                            value={packet.manifest.status}
                            onChange={(e) =>
                              mutatePacket((d) => {
                                d.manifest.status = e.target.value as PacketStatus;
                                return d;
                              })
                            }
                            className="mt-1 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
                          >
                            {STATUS_OPTIONS.map((s) => (
                              <option key={s} value={s}>
                                {formatLabel(s)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Jurisdiction</span>
                          <input
                            type="text"
                            value={packet.manifest.jurisdiction ?? ""}
                            onChange={(e) =>
                              mutatePacket((d) => {
                                d.manifest.jurisdiction = e.target.value || null;
                                return d;
                              })
                            }
                            className="mt-1 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Permit Type</span>
                          <input
                            type="text"
                            value={packet.manifest.permit_type ?? ""}
                            onChange={(e) =>
                              mutatePacket((d) => {
                                d.manifest.permit_type = e.target.value || null;
                                return d;
                              })
                            }
                            className="mt-1 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="pt-5 border-t border-[#18243E]">
                      <h3 className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[#C8A96B] mb-3">
                        Project (CEQ Entity 1)
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Project Title</span>
                          <input
                            type="text"
                            value={packet.project.title}
                            onChange={(e) =>
                              mutatePacket((d) => {
                                d.project.title = e.target.value;
                                return d;
                              })
                            }
                            className="mt-1 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Lead Agency</span>
                          <input
                            type="text"
                            value={packet.project.lead_agency ?? ""}
                            onChange={(e) =>
                              mutatePacket((d) => {
                                d.project.lead_agency = e.target.value || null;
                                return d;
                              })
                            }
                            className="mt-1 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
                          />
                        </label>
                        <label className="block md:col-span-2">
                          <span className="text-xs text-[#AAB7C8]">Description</span>
                          <textarea
                            rows={3}
                            value={packet.project.description}
                            onChange={(e) =>
                              mutatePacket((d) => {
                                d.project.description = e.target.value;
                                return d;
                              })
                            }
                            className="mt-1 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Project Type</span>
                          <input
                            type="text"
                            value={packet.project.project_type ?? ""}
                            onChange={(e) =>
                              mutatePacket((d) => {
                                d.project.project_type = e.target.value || null;
                                return d;
                              })
                            }
                            className="mt-1 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Sector</span>
                          <input
                            type="text"
                            value={packet.project.sector ?? ""}
                            onChange={(e) =>
                              mutatePacket((d) => {
                                d.project.sector = e.target.value || null;
                                return d;
                              })
                            }
                            className="mt-1 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Latitude (GIS)</span>
                          <input
                            type="number"
                            step="any"
                            value={packet.project.latitude ?? ""}
                            onChange={(e) =>
                              mutatePacket((d) => {
                                d.project.latitude =
                                  e.target.value === "" ? null : Number(e.target.value);
                                return d;
                              })
                            }
                            className="mt-1 w-full px-3 py-2 text-sm font-mono-code rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Longitude (GIS)</span>
                          <input
                            type="number"
                            step="any"
                            value={packet.project.longitude ?? ""}
                            onChange={(e) =>
                              mutatePacket((d) => {
                                d.project.longitude =
                                  e.target.value === "" ? null : Number(e.target.value);
                                return d;
                              })
                            }
                            className="mt-1 w-full px-3 py-2 text-sm font-mono-code rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Estimated Value (USD)</span>
                          <input
                            type="number"
                            step="any"
                            value={packet.project.estimated_value ?? ""}
                            onChange={(e) =>
                              mutatePacket((d) => {
                                d.project.estimated_value =
                                  e.target.value === "" ? null : Number(e.target.value);
                                return d;
                              })
                            }
                            className="mt-1 w-full px-3 py-2 text-sm font-mono-code rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Notes */}
                    <div className="pt-5 border-t border-[#18243E]">
                      <h3 className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[#C8A96B] mb-3">
                        Notes
                      </h3>
                      <div className="space-y-2 mb-3">
                        {packet.notes.map((n, idx) => (
                          <div
                            key={idx}
                            className="flex items-start justify-between gap-3 px-3 py-2 rounded bg-[#030509] border border-[#1E2A44] text-xs text-[#D9E0E8]"
                          >
                            <span>{n}</span>
                            <button
                              type="button"
                              onClick={() =>
                                mutatePacket((d) => {
                                  d.notes.splice(idx, 1);
                                  return d;
                                })
                              }
                              className="text-[#8A9BB5] hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Add packet note..."
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          className="flex-1 px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!noteInput.trim()) return;
                            mutatePacket((d) => {
                              d.notes.push(noteInput.trim());
                              return d;
                            });
                            setNoteInput("");
                          }}
                          className="px-3 py-2 text-xs font-medium rounded bg-[#162642] hover:bg-[#1E3357] border border-[#2A3B5E] cursor-pointer"
                        >
                          Add Note
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {tab === "entities" && (
                  <div className="space-y-6">
                    {/* Applicants */}
                    <div>
                      <h3 className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[#C8A96B] mb-3">
                        Applicants & Sponsors
                      </h3>
                      <div className="overflow-x-auto mb-3 border border-[#1E2A44] rounded">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#0D172B] text-[#AAB7C8] font-mono-code uppercase text-[10px]">
                            <tr>
                              <th className="px-3 py-2">ID</th>
                              <th className="px-3 py-2">Name</th>
                              <th className="px-3 py-2">Organization</th>
                              <th className="px-3 py-2">Role</th>
                              <th className="px-3 py-2">Contact</th>
                              <th className="px-3 py-2 w-10"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#152038]">
                            {packet.applicants.map((a) => (
                              <tr key={a.id} className="bg-[#030509]/60">
                                <td className="px-3 py-2 font-mono-code text-[#C8A96B]">{a.id}</td>
                                <td className="px-3 py-2 font-medium text-[#F4F3EF]">{a.name}</td>
                                <td className="px-3 py-2 text-[#D9E0E8]">{a.organization || "—"}</td>
                                <td className="px-3 py-2 text-[#AAB7C8]">{a.role}</td>
                                <td className="px-3 py-2 text-[#AAB7C8]">
                                  {[a.email, a.phone].filter(Boolean).join(" · ") || "—"}
                                </td>
                                <td className="px-3 py-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      mutatePacket((d) => {
                                        d.applicants = d.applicants.filter((x) => x.id !== a.id);
                                        return d;
                                      })
                                    }
                                    className="text-[#8A9BB5] hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                        <input
                          type="text"
                          placeholder="Name *"
                          value={appForm.name}
                          onChange={(e) => setAppForm({ ...appForm, name: e.target.value })}
                          className="px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <input
                          type="text"
                          placeholder="Organization"
                          value={appForm.organization}
                          onChange={(e) => setAppForm({ ...appForm, organization: e.target.value })}
                          className="px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <input
                          type="text"
                          placeholder="Email"
                          value={appForm.email}
                          onChange={(e) => setAppForm({ ...appForm, email: e.target.value })}
                          className="px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <select
                          value={appForm.role}
                          onChange={(e) => setAppForm({ ...appForm, role: e.target.value })}
                          className="px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352]"
                        >
                          <option value="applicant">applicant</option>
                          <option value="agent">agent</option>
                          <option value="owner">owner</option>
                          <option value="contractor">contractor</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            if (!appForm.name.trim()) return;
                            mutatePacket((d) => {
                              d.applicants.push({
                                id: newId("APP"),
                                name: appForm.name.trim(),
                                organization: appForm.organization.trim() || null,
                                email: appForm.email.trim() || null,
                                phone: appForm.phone.trim() || null,
                                address: null,
                                role: appForm.role,
                              });
                              return d;
                            });
                            setAppForm({ name: "", organization: "", email: "", phone: "", role: "applicant" });
                          }}
                          className="px-3 py-1.5 text-xs font-medium rounded bg-[#315D91] hover:bg-[#3A6BA6] cursor-pointer"
                        >
                          Add Applicant
                        </button>
                      </div>
                    </div>

                    {/* Processes */}
                    <div className="pt-5 border-t border-[#18243E]">
                      <h3 className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[#C8A96B] mb-3">
                        Processes (CEQ Entity 2)
                      </h3>
                      <div className="overflow-x-auto mb-3 border border-[#1E2A44] rounded">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#0D172B] text-[#AAB7C8] font-mono-code uppercase text-[10px]">
                            <tr>
                              <th className="px-3 py-2">ID</th>
                              <th className="px-3 py-2">Process Type</th>
                              <th className="px-3 py-2">Family</th>
                              <th className="px-3 py-2">Lead Agency</th>
                              <th className="px-3 py-2">Status</th>
                              <th className="px-3 py-2 w-10"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#152038]">
                            {packet.processes.map((p) => (
                              <tr key={p.id} className="bg-[#030509]/60">
                                <td className="px-3 py-2 font-mono-code text-[#C8A96B]">{p.id}</td>
                                <td className="px-3 py-2 font-medium text-[#F4F3EF]">
                                  {p.process_type}
                                </td>
                                <td className="px-3 py-2 text-[#D9E0E8]">
                                  {p.process_family || "—"}
                                </td>
                                <td className="px-3 py-2 text-[#AAB7C8]">{p.lead_agency || "—"}</td>
                                <td className="px-3 py-2 text-[#9DC2F0] font-mono-code">
                                  {p.status}
                                </td>
                                <td className="px-3 py-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      mutatePacket((d) => {
                                        d.processes = d.processes.filter((x) => x.id !== p.id);
                                        return d;
                                      })
                                    }
                                    className="text-[#8A9BB5] hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                        <input
                          type="text"
                          placeholder="Process type (e.g. NEPA_EA)"
                          value={procForm.process_type}
                          onChange={(e) => setProcForm({ ...procForm, process_type: e.target.value })}
                          className="px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <input
                          type="text"
                          placeholder="Family (e.g. construction)"
                          value={procForm.process_family}
                          onChange={(e) =>
                            setProcForm({ ...procForm, process_family: e.target.value })
                          }
                          className="px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <input
                          type="text"
                          placeholder="Lead agency"
                          value={procForm.lead_agency}
                          onChange={(e) => setProcForm({ ...procForm, lead_agency: e.target.value })}
                          className="px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <input
                          type="text"
                          placeholder="Status"
                          value={procForm.status}
                          onChange={(e) => setProcForm({ ...procForm, status: e.target.value })}
                          className="px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!procForm.process_type.trim()) return;
                            mutatePacket((d) => {
                              d.processes.push({
                                id: newId("PROC"),
                                process_type: procForm.process_type.trim(),
                                process_family: procForm.process_family.trim() || null,
                                lead_agency: procForm.lead_agency.trim() || null,
                                status: procForm.status.trim() || "initiated",
                                start_date: null,
                                target_decision_date: null,
                                federal_unique_id: null,
                              });
                              return d;
                            });
                            setProcForm({
                              process_type: "",
                              process_family: "",
                              lead_agency: "",
                              status: "initiated",
                            });
                          }}
                          className="px-3 py-1.5 text-xs font-medium rounded bg-[#315D91] hover:bg-[#3A6BA6] cursor-pointer"
                        >
                          Add Process
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {tab === "documents" && (
                  <div className="space-y-6">
                    {/* Upload real attachment */}
                    <form
                      onSubmit={handleAttachFile}
                      className="p-4 rounded bg-[#030509] border border-[#243352] space-y-3"
                    >
                      <h3 className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[#C8A96B]">
                        Attach Scanned File (computes SHA-256 & OCR preview)
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <input
                          ref={attFileRef}
                          type="file"
                          className="text-xs text-[#D9E0E8] file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-medium file:bg-[#162642] file:text-[#F4F3EF] hover:file:bg-[#1F3559]"
                        />
                        <input
                          type="text"
                          placeholder="Document title (optional)"
                          value={attTitle}
                          onChange={(e) => setAttTitle(e.target.value)}
                          className="px-2.5 py-1.5 text-xs rounded bg-[#080F1D] border border-[#243352]"
                        />
                        <select
                          value={attType}
                          onChange={(e) => setAttType(e.target.value as DocumentType)}
                          className="px-2.5 py-1.5 text-xs rounded bg-[#080F1D] border border-[#243352]"
                        >
                          {DOC_TYPE_OPTIONS.map((dt) => (
                            <option key={dt} value={dt}>
                              {formatLabel(dt)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-4 text-xs text-[#D9E0E8]">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={attScanned}
                              onChange={(e) => setAttScanned(e.target.checked)}
                            />
                            Scanned document
                          </label>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={attPrimary}
                              onChange={(e) => setAttPrimary(e.target.checked)}
                            />
                            Primary attachment
                          </label>
                        </div>
                        <button
                          type="submit"
                          disabled={busy}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#C8A96B] hover:bg-[#D7BA7F] text-[#030509] cursor-pointer disabled:opacity-50"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Attach to Packet
                        </button>
                      </div>
                    </form>

                    {/* Documents list */}
                    <div>
                      <h3 className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[#C8A96B] mb-3">
                        Document References ({packet.documents.length})
                      </h3>
                      <div className="space-y-2.5">
                        {packet.documents.map((doc) => {
                          const linkedAtt = packet.attachments.find(
                            (a) => a.document_ref_id === doc.id
                          );
                          return (
                            <div
                              key={doc.id}
                              className="p-3.5 rounded bg-[#030509]/70 border border-[#1E2A44]"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono-code text-[11px] text-[#C8A96B]">
                                      {doc.id}
                                    </span>
                                    <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#16233E] text-[#D9E0E8]">
                                      {formatLabel(doc.document_type)}
                                    </span>
                                    {doc.is_scanned && (
                                      <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#C8A96B]/20 text-[#E6CC92] border border-[#C8A96B]/40">
                                        scanned
                                      </span>
                                    )}
                                    {linkedAtt && (
                                      <span className="text-[10px] font-mono-code text-emerald-300">
                                        attached: {linkedAtt.stored_path} ({linkedAtt.size_bytes} B)
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-1 text-sm font-medium text-[#F4F3EF]">
                                    {doc.title}
                                  </p>
                                  <p className="mt-0.5 text-xs text-[#AAB7C8]">
                                    {doc.file_name || "No filename"}
                                    {doc.page_count ? ` · ~${doc.page_count} page(s)` : ""}
                                    {` · OCR: ${doc.ocr_status}`}
                                  </p>
                                  {doc.checksum_sha256 && (
                                    <p className="mt-1 font-mono-code text-[10px] text-[#8A9BB5] break-all">
                                      SHA-256: {doc.checksum_sha256}
                                    </p>
                                  )}
                                  {doc.extracted_text_preview && (
                                    <pre className="mt-2 p-2.5 rounded bg-[#080F1D] border border-[#1E2A44] text-[11px] font-mono-code text-[#D9E0E8] whitespace-pre-wrap max-h-36 overflow-y-auto">
                                      {doc.extracted_text_preview}
                                    </pre>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    mutatePacket((d) => {
                                      d.documents = d.documents.filter((x) => x.id !== doc.id);
                                      d.attachments = d.attachments.filter(
                                        (a) => a.document_ref_id !== doc.id
                                      );
                                      return d;
                                    })
                                  }
                                  className="text-[#8A9BB5] hover:text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Add metadata-only DocumentRef */}
                    <div className="pt-4 border-t border-[#18243E]">
                      <h3 className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[#AAB7C8] mb-2">
                        Add Document Reference (Metadata Only)
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                        <input
                          type="text"
                          placeholder="Title *"
                          value={docForm.title}
                          onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
                          className="px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <select
                          value={docForm.document_type}
                          onChange={(e) =>
                            setDocForm({ ...docForm, document_type: e.target.value as DocumentType })
                          }
                          className="px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352]"
                        >
                          {DOC_TYPE_OPTIONS.map((dt) => (
                            <option key={dt} value={dt}>
                              {formatLabel(dt)}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="File name (e.g. plan.pdf)"
                          value={docForm.file_name}
                          onChange={(e) => setDocForm({ ...docForm, file_name: e.target.value })}
                          className="px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!docForm.title.trim()) return;
                            mutatePacket((d) => {
                              d.documents.push({
                                id: newId("DOC"),
                                document_type: docForm.document_type,
                                title: docForm.title.trim(),
                                description: docForm.description.trim() || null,
                                file_name: docForm.file_name.trim() || null,
                                mime_type: null,
                                page_count: null,
                                checksum_sha256: null,
                                is_scanned: docForm.is_scanned,
                                ocr_status: "not_attempted",
                                extracted_text_preview: null,
                                keywords: docForm.keywords
                                  .split(",")
                                  .map((k) => k.trim())
                                  .filter(Boolean),
                                publication_date: null,
                              });
                              return d;
                            });
                            setDocForm({
                              title: "",
                              document_type: DocumentType.SITE_PLAN,
                              file_name: "",
                              is_scanned: false,
                              description: "",
                              keywords: "",
                            });
                          }}
                          className="px-3 py-1.5 text-xs font-medium rounded bg-[#315D91] hover:bg-[#3A6BA6] cursor-pointer"
                        >
                          Add Reference
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {tab === "signatures" && (
                  <div className="space-y-5">
                    <div className="space-y-2.5">
                      {packet.signatures.map((sig) => (
                        <div
                          key={sig.id}
                          className="p-3.5 rounded bg-[#030509]/70 border border-[#1E2A44] flex items-start justify-between gap-3"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono-code text-[11px] text-[#C8A96B]">
                                {sig.id}
                              </span>
                              <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#315D91]/25 border border-[#315D91]/50 text-[#9DC2F0]">
                                {formatLabel(sig.signature_type)}
                              </span>
                            </div>
                            <p className="mt-1 text-sm font-medium text-[#F4F3EF]">
                              {sig.signer_name}
                            </p>
                            <p className="text-xs text-[#AAB7C8]">{sig.signer_role}</p>
                            {sig.notes && <p className="mt-1 text-xs text-[#D9E0E8]">{sig.notes}</p>}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              mutatePacket((d) => {
                                d.signatures = d.signatures.filter((x) => x.id !== sig.id);
                                return d;
                              })
                            }
                            className="text-[#8A9BB5] hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="pt-4 border-t border-[#18243E] grid grid-cols-1 md:grid-cols-5 gap-2">
                      <input
                        type="text"
                        placeholder="Signer name *"
                        value={sigForm.signer_name}
                        onChange={(e) => setSigForm({ ...sigForm, signer_name: e.target.value })}
                        className="px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352]"
                      />
                      <input
                        type="text"
                        placeholder="Role *"
                        value={sigForm.signer_role}
                        onChange={(e) => setSigForm({ ...sigForm, signer_role: e.target.value })}
                        className="px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352]"
                      />
                      <select
                        value={sigForm.signature_type}
                        onChange={(e) =>
                          setSigForm({ ...sigForm, signature_type: e.target.value as SignatureType })
                        }
                        className="px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352]"
                      >
                        {SIG_TYPE_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {formatLabel(st)}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Notes"
                        value={sigForm.notes}
                        onChange={(e) => setSigForm({ ...sigForm, notes: e.target.value })}
                        className="px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!sigForm.signer_name.trim() || !sigForm.signer_role.trim()) return;
                          mutatePacket((d) => {
                            d.signatures.push({
                              id: newId("SIG"),
                              signer_name: sigForm.signer_name.trim(),
                              signer_role: sigForm.signer_role.trim(),
                              signature_type: sigForm.signature_type,
                              signed_at: new Date().toISOString(),
                              document_ref_id: null,
                              certificate_info: null,
                              notes: sigForm.notes.trim() || null,
                            });
                            return d;
                          });
                          setSigForm({
                            signer_name: "",
                            signer_role: "",
                            signature_type: SignatureType.ELECTRONIC,
                            notes: "",
                          });
                        }}
                        className="px-3 py-1.5 text-xs font-medium rounded bg-[#315D91] hover:bg-[#3A6BA6] cursor-pointer"
                      >
                        Add Signature
                      </button>
                    </div>
                  </div>
                )}

                {tab === "validation" && validation && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">
                        Status:{" "}
                        <span
                          className={
                            validation.valid
                              ? "text-emerald-400 font-mono-code"
                              : "text-rose-400 font-mono-code"
                          }
                        >
                          {validation.valid ? "PASS" : "FAIL"}
                        </span>
                      </p>
                      <span className="text-xs text-[#AAB7C8]">
                        Save changes to re-run PacketValidator rules
                      </span>
                    </div>

                    {validation.issues.length === 0 ? (
                      <div className="p-4 rounded bg-emerald-950/30 border border-emerald-700/50 text-sm text-emerald-200 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4" />
                        No structural or business-rule issues found.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {validation.issues.map((issue, i) => (
                          <div
                            key={`${issue.code}-${i}`}
                            className="p-3 rounded bg-[#030509] border border-[#1E2A44] flex items-start gap-3"
                          >
                            {issueIcon(issue.level)}
                            <div className="text-xs">
                              <div className="font-mono-code text-[#F4F3EF]">
                                [{issue.level.toUpperCase()}] {issue.code}
                                {issue.path && (
                                  <span className="ml-2 text-[#8A9BB5]">{issue.path}</span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[#D9E0E8]">{issue.message}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {tab === "ceq" && ceqView && (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[#C8A96B]">
                        ceq_view.json — CEQ NEPA & Permitting Data Standard v1.2 Projection
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleCopy("ceq", JSON.stringify(ceqView, null, 2))}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded border border-[#2A3B5E] hover:border-[#C8A96B]/60 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copiedKey === "ceq" ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <pre className="p-4 rounded bg-[#030509] border border-[#1E2A44] font-mono-code text-xs text-[#D9E0E8] overflow-x-auto max-h-[60vh]">
                      {JSON.stringify(ceqView, null, 2)}
                    </pre>
                  </div>
                )}

                {tab === "manifest" && (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[#C8A96B]">
                        manifest.json — Complete PermitPacket Payload
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleCopy("manifest", JSON.stringify(packet, null, 2))}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded border border-[#2A3B5E] hover:border-[#C8A96B]/60 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copiedKey === "manifest" ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <pre className="p-4 rounded bg-[#030509] border border-[#1E2A44] font-mono-code text-xs text-[#D9E0E8] overflow-x-auto max-h-[60vh]">
                      {JSON.stringify(packet, null, 2)}
                    </pre>
                  </div>
                )}

                {tab === "extractor" && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[#C8A96B]">
                        AttachmentExtractor Inspector
                      </h3>
                      <p className="mt-1 text-xs text-[#AAB7C8]">
                        Inspect any PDF, image, or text file to compute SHA-256 checksum, size, PDF
                        page estimate, and text preview.
                      </p>
                    </div>
                    <input
                      ref={extractorFileRef}
                      type="file"
                      onChange={handleInspectFile}
                      className="text-xs text-[#D9E0E8] file:mr-3 file:py-2 file:px-4 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-[#315D91] file:text-white hover:file:bg-[#3A6BA6]"
                    />
                    {extracted && (
                      <div className="p-4 rounded bg-[#030509] border border-[#1E2A44] space-y-2 text-xs font-mono-code">
                        <div>
                          <span className="text-[#8A9BB5]">filename:</span> {extracted.filename}
                        </div>
                        <div>
                          <span className="text-[#8A9BB5]">size_bytes:</span> {extracted.size_bytes}
                        </div>
                        <div>
                          <span className="text-[#8A9BB5]">page_estimate:</span>{" "}
                          {extracted.page_estimate ?? "null"}
                        </div>
                        <div>
                          <span className="text-[#8A9BB5]">ocr_status:</span> {extracted.ocr_status}
                        </div>
                        <div className="break-all">
                          <span className="text-[#8A9BB5]">sha256:</span> {extracted.sha256}
                        </div>
                        {extracted.text_preview && (
                          <pre className="mt-2 p-3 rounded bg-[#080F1D] border border-[#1E2A44] text-[#D9E0E8] whitespace-pre-wrap">
                            {extracted.text_preview}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Create Packet Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePacket}
            className="w-full max-w-lg bg-[#080F1D] border border-[#2A3B5E] rounded-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-[#F4F3EF]">
                New PermitPacket
              </h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="text-[#AAB7C8] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="block">
              <span className="text-xs text-[#AAB7C8]">Packet Title *</span>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Example Project Permit Application"
                className="mt-1 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#AAB7C8]">Project Title *</span>
              <input
                type="text"
                required
                value={newProjectTitle}
                onChange={(e) => setNewProjectTitle(e.target.value)}
                placeholder="Phase 1 Infrastructure Upgrade"
                className="mt-1 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#AAB7C8]">Project Description</span>
              <textarea
                rows={2}
                value={newProjectDesc}
                onChange={(e) => setNewProjectDesc(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs text-[#AAB7C8]">Primary Applicant *</span>
                <input
                  type="text"
                  required
                  value={newApplicant}
                  onChange={(e) => setNewApplicant(e.target.value)}
                  placeholder="Alex Rivera"
                  className="mt-1 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-[#AAB7C8]">Jurisdiction</span>
                <input
                  type="text"
                  value={newJurisdiction}
                  onChange={(e) => setNewJurisdiction(e.target.value)}
                  placeholder="Example County, CA"
                  className="mt-1 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B] focus:outline-none"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-4 py-2 text-xs rounded border border-[#2A3B5E] text-[#D9E0E8] hover:bg-[#0D172B] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-xs font-semibold rounded bg-[#C8A96B] hover:bg-[#D7BA7F] text-[#030509] cursor-pointer disabled:opacity-50"
              >
                Create Packet
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
