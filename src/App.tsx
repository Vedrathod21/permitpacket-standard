import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  FileArchive,
  FileSearch,
  Info,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  analyzeDocumentDeterministic,
  DocumentType,
  type ExtractedFileInfo,
  newId,
  PacketBuilder,
  PacketStatus,
  parseGeoJsonImport,
  type PermitPacket,
  RULE_PROFILES,
  SignatureType,
  type UserRole,
  type ValidationIssue,
  type ValidationResult,
} from "./permitpacket";
import { SAMPLE_SCANNED_FORM_TEXT } from "./data/demoPacket";
import WorkflowPanel from "./components/WorkflowPanel";
import AnalyticsPanel from "./components/AnalyticsPanel";
import { SecurityTrustPanel } from "./components/SecurityTrustPanel";
import { CloudDynastyEmblem } from "./components/CloudDynastyEmblem";
import { CloudDynastyShowcase } from "./components/CloudDynastyShowcase";
import { CloudDynastyFooter } from "./components/CloudDynastyFooter";

interface PacketSummary {
  packet_id: string;
  title: string;
  status: PacketStatus;
  jurisdiction: string | null;
  permit_type: string | null;
  rule_profile: string;
  project_title: string;
  updated_at: string;
  counts: {
    applicants: number;
    processes: number;
    documents: number;
    attachments: number;
    signatures: number;
    open_tasks: number;
  };
  validation: {
    valid: boolean;
    errors: number;
    warnings: number;
    completeness_pct: number;
  };
}

interface AiDocResult {
  document_type: string;
  confidence: number;
  summary: string;
  project_title: string | null;
  applicant_name: string | null;
  applicant_organization: string | null;
  jurisdiction: string | null;
  agency_names: string[];
  permit_numbers: string[];
  dates_found: string[];
  missing_or_unclear: string[];
  needs_human_review: boolean;
  advisory_notice: string;
}

interface AiValidationResult {
  overall_assessment: string;
  findings: {
    severity: "error" | "warning" | "info";
    code: string;
    field: string;
    message: string;
    suggested_correction: string;
    source_reference: string;
  }[];
  needs_human_review: boolean;
  advisory_notice: string;
}

type ActiveTab =
  | "overview"
  | "bridge"
  | "workflow"
  | "entities"
  | "documents"
  | "signatures"
  | "validation"
  | "gis"
  | "analytics"
  | "manifest"
  | "extractor";

const STATUS_OPTIONS = Object.values(PacketStatus);
const DOC_TYPE_OPTIONS = Object.values(DocumentType);
const SIG_TYPE_OPTIONS = Object.values(SignatureType);

function formatLabel(value: string): string {
  return value.replace(/_/g, " ");
}

function statusTextColor(status: string): string {
  switch (status) {
    case "approved":
      return "text-emerald-400";
    case "denied":
      return "text-rose-400";
    case "additional_info_required":
      return "text-[#D9BD82]";
    case "submitted":
    case "under_review":
    case "resubmitted":
      return "text-[#8AB4E8]";
    default:
      return "text-[#AAB7C8]";
  }
}

function issueIcon(level: ValidationIssue["level"]) {
  if (level === "error") return <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />;
  if (level === "warning") return <AlertTriangle className="w-4 h-4 text-[#C8A96B] shrink-0 mt-0.5" />;
  return <Info className="w-4 h-4 text-[#6FA0DB] shrink-0 mt-0.5" />;
}

export default function App() {
  const [summaries, setSummaries] = useState<PacketSummary[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [packet, setPacket] = useState<PermitPacket | null>(null);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [ceqView, setCeqView] = useState<Record<string, unknown> | null>(null);
  const [geoJson, setGeoJson] = useState<Record<string, unknown> | null>(null);
  const [viewMode, setViewMode] = useState<"showcase" | "workbench">("showcase");
  const [scrollProgress, setScrollProgress] = useState(0);
  const [tab, setTab] = useState<ActiveTab>("overview");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Sidebar search & filter
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Create modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newProjectTitle, setNewProjectTitle] = useState("");
  const [newProjectDesc, setNewProjectDesc] = useState("");
  const [newApplicant, setNewApplicant] = useState("");
  const [newJurisdiction, setNewJurisdiction] = useState("");

  // Entity inline forms
  const [appForm, setAppForm] = useState({ name: "", organization: "", email: "", phone: "", role: "applicant" });
  const [procForm, setProcForm] = useState({ process_type: "", process_family: "", lead_agency: "", status: "initiated", permit_number: "" });
  const [docForm, setDocForm] = useState<{
    title: string;
    document_type: DocumentType;
    file_name: string;
    is_scanned: boolean;
  }>({
    title: "",
    document_type: DocumentType.SITE_PLAN,
    file_name: "",
    is_scanned: false,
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

  // Scan Bridge + Intelligence
  const [bridgeText, setBridgeText] = useState(SAMPLE_SCANNED_FORM_TEXT);
  const [bridgeFilename, setBridgeFilename] = useState("application_form_scanned.txt");
  const bridgeIntel = useMemo(
    () => analyzeDocumentDeterministic(bridgeFilename, bridgeText),
    [bridgeFilename, bridgeText]
  );
  const bridgeParsed = bridgeIntel.parsed_form;
  const bridgeFileRef = useRef<HTMLInputElement>(null);

  // Optional Server-Side Gemini AI state
  const [aiDocResult, setAiDocResult] = useState<AiDocResult | null>(null);
  const [aiDocError, setAiDocError] = useState<string | null>(null);
  const [aiValResult, setAiValResult] = useState<AiValidationResult | null>(null);
  const [aiValError, setAiValError] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  // GIS import
  const [geoInput, setGeoInput] = useState("");

  // Attachment upload
  const [attTitle, setAttTitle] = useState("");
  const [attType, setAttType] = useState<string>("");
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
    }, 4500);
  }, []);

  const applyServerBundle = useCallback(
    (data: {
      packet: PermitPacket;
      validation: ValidationResult;
      ceqView: Record<string, unknown>;
      geoJson?: Record<string, unknown>;
    }) => {
      setActiveId(data.packet.manifest.packet_id);
      setPacket(data.packet);
      setValidation(data.validation);
      setCeqView(data.ceqView);
      if (data.geoJson) setGeoJson(data.geoJson);
      setDirty(false);
    },
    []
  );

  const loadSummaries = useCallback(async () => {
    const res = await fetch("/api/packets");
    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const body = await res.json();
        if (body?.error) detail = `${detail}: ${body.error}`;
      } catch {
        /* ignore non-JSON body */
      }
      throw new Error(`Failed to load packets (${detail})`);
    }
    const data = (await res.json()) as { packets: PacketSummary[] };
    setSummaries(data.packets);
    return data.packets;
  }, []);

  const loadPacket = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/packets/${encodeURIComponent(id)}`);
      if (!res.ok) {
        if (res.status === 404) {
          throw new Error("PACKET_NOT_FOUND");
        }
        throw new Error(`Failed to load packet (HTTP ${res.status})`);
      }
      const data = await res.json();
      applyServerBundle(data);
      setConfirmDeleteId(null);
      setAiValResult(null);
      setAiValError(null);

      const scanWithText = (data.packet as PermitPacket).documents.find((d) =>
        d.extracted_text_preview?.trim()
      );
      if (scanWithText?.extracted_text_preview) {
        setBridgeText(scanWithText.extracted_text_preview);
        setBridgeFilename(scanWithText.file_name || "scanned_form.txt");
      }
    },
    [applyServerBundle]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await loadSummaries();
        if (!cancelled && list.length > 0) {
          try {
            await loadPacket(list[0].packet_id);
          } catch (err) {
            // Recover gracefully if an ephemeral serverless instance rotated between requests
            if (err instanceof Error && err.message === "PACKET_NOT_FOUND") {
              const refreshed = await loadSummaries();
              if (!cancelled && refreshed.length > 0) {
                await loadPacket(refreshed[0].packet_id);
              }
            } else {
              throw err;
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : "Failed to initialize";
          flash("error", msg === "PACKET_NOT_FOUND" ? "Packet not found." : msg);
        }
      } finally {
        if (!cancelled) setLoadingList(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadPacket, loadSummaries, flash]);

  useEffect(() => {
    const updateScroll = () => {
      const el = document.documentElement;
      const total = el.scrollHeight - el.clientHeight;
      const next = total > 0 ? Math.min(1, Math.max(0, window.scrollY / total)) : 0;
      setScrollProgress(next);
    };
    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", updateScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScroll);
      window.removeEventListener("resize", updateScroll);
    };
  }, [viewMode]);

  const enterWorkbench = useCallback(
    async (targetTab?: string, packetId?: string) => {
      if (targetTab) setTab(targetTab as ActiveTab);
      if (packetId && packetId !== activeId) {
        try {
          await loadPacket(packetId);
        } catch {
          /* ignore if unavailable */
        }
      }
      setViewMode("workbench");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [activeId, loadPacket]
  );

  const navigatePillar = useCallback((sectionId: string) => {
    if (viewMode !== "showcase") {
      setViewMode("showcase");
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
    }
  }, [viewMode]);

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summaries.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.packet_id.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.project_title.toLowerCase().includes(q) ||
        (item.jurisdiction ?? "").toLowerCase().includes(q)
      );
    });
  }, [summaries, searchQuery, statusFilter]);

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
      applyServerBundle(data);
      await loadSummaries();
      flash("ok", "Packet saved, audited, and validated.");
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  const handleTransition = async (
    target: PacketStatus,
    actor: string,
    role: UserRole,
    reason: string
  ) => {
    if (!packet) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/packets/${encodeURIComponent(packet.manifest.packet_id)}/transition`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ to_status: target, actor, role, reason }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        if (data.packet) applyServerBundle(data);
        throw new Error(data.error || "Transition denied");
      }
      applyServerBundle(data);
      await loadSummaries();
      flash("ok", `Status updated to ${formatLabel(target)}.`);
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Transition failed");
    } finally {
      setBusy(false);
    }
  };

  const handleAddTask = async (title: string, assignee: string, dueDate: string) => {
    if (!packet) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/packets/${encodeURIComponent(packet.manifest.packet_id)}/tasks`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, assignee, due_date: dueDate || null }),
        }
      );
      if (!res.ok) throw new Error((await res.json()).error || "Failed to add task");
      const data = await res.json();
      applyServerBundle(data);
      await loadSummaries();
      flash("ok", "Review task added.");
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Failed to add task");
    } finally {
      setBusy(false);
    }
  };

  const handleAddComment = async (author: string, author_role: UserRole, body: string) => {
    if (!packet) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/packets/${encodeURIComponent(packet.manifest.packet_id)}/comments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ author, author_role, body }),
        }
      );
      if (!res.ok) throw new Error((await res.json()).error || "Failed to post comment");
      const data = await res.json();
      applyServerBundle(data);
      flash("ok", "Comment added.");
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Failed to post comment");
    } finally {
      setBusy(false);
    }
  };

  const handleAiAnalyzeDoc = async () => {
    setAiBusy(true);
    setAiDocError(null);
    setAiDocResult(null);
    try {
      const res = await fetch("/api/ai/analyze-document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: bridgeFilename, text: bridgeText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI analysis unavailable");
      setAiDocResult(data.analysis);
    } catch (err) {
      setAiDocError(err instanceof Error ? err.message : "AI analysis failed");
    } finally {
      setAiBusy(false);
    }
  };

  const handleAiValidatePacket = async () => {
    if (!packet) return;
    setAiBusy(true);
    setAiValError(null);
    setAiValResult(null);
    try {
      const res = await fetch("/api/ai/validate-packet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packet }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI advisory validation unavailable");
      setAiValResult(data.advisory);
    } catch (err) {
      setAiValError(err instanceof Error ? err.message : "AI advisory validation failed");
    } finally {
      setAiBusy(false);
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
      applyServerBundle(data);
      setShowNewModal(false);
      setNewTitle("");
      setNewProjectTitle("");
      setNewProjectDesc("");
      setNewApplicant("");
      setNewJurisdiction("");
      setTab("overview");
      setViewMode("workbench");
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
      setConfirmDeleteId(null);
      if (activeId === id) {
        if (list.length > 0) await loadPacket(list[0].packet_id);
        else {
          setActiveId(null);
          setPacket(null);
          setValidation(null);
          setCeqView(null);
          setGeoJson(null);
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
      applyServerBundle(data);
      setBridgeText(SAMPLE_SCANNED_FORM_TEXT);
      setBridgeFilename("application_form_scanned.txt");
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
      applyServerBundle(data);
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
      if (attType) formData.append("document_type", attType);
      formData.append("is_scanned", String(attScanned));
      formData.append("is_primary", String(attPrimary));

      const res = await fetch(
        `/api/packets/${encodeURIComponent(packet.manifest.packet_id)}/attachments`,
        { method: "POST", body: formData }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      applyServerBundle(data);
      setAttTitle("");
      if (data.extracted?.text_preview) {
        setBridgeText(data.extracted.text_preview);
        setBridgeFilename(file.name);
      }
      if (attFileRef.current) attFileRef.current.value = "";
      await loadSummaries();
      flash("ok", `Verified and attached ${file.name} (SHA-256 computed).`);
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const handleLoadBridgeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setBridgeText(text);
      setBridgeFilename(file.name);
      setAiDocResult(null);
      setAiDocError(null);
      flash("ok", `Loaded ${file.name} into Scan Bridge.`);
    } catch {
      flash("error", "Could not read file as text.");
    } finally {
      if (bridgeFileRef.current) bridgeFileRef.current.value = "";
    }
  };

  const handleApplyBridgeFields = () => {
    if (!packet || bridgeParsed.matched_fields.length === 0) {
      flash("error", "No structured fields detected in the form text.");
      return;
    }
    mutatePacket((d) => {
      if (bridgeParsed.jurisdiction) d.manifest.jurisdiction = bridgeParsed.jurisdiction;
      if (bridgeParsed.project_title) d.project.title = bridgeParsed.project_title;
      if (bridgeParsed.description) d.project.description = bridgeParsed.description;
      if (bridgeParsed.address) d.project.location_description = bridgeParsed.address;
      if (bridgeParsed.estimated_value !== null) d.project.estimated_value = bridgeParsed.estimated_value;
      if (bridgeParsed.applicant_name) {
        const exists = d.applicants.some(
          (a) => a.name.toLowerCase() === bridgeParsed.applicant_name!.toLowerCase()
        );
        if (!exists) {
          d.applicants.push({
            id: newId("APP"),
            name: bridgeParsed.applicant_name,
            organization: bridgeParsed.applicant_organization,
            email: null,
            phone: null,
            address: bridgeParsed.address,
            role: "applicant",
          });
        }
      }
      if (bridgeParsed.signature_name) {
        const exists = d.signatures.some(
          (s) => s.signer_name.toLowerCase() === bridgeParsed.signature_name!.toLowerCase()
        );
        if (!exists) {
          const sigType = bridgeParsed.signature_type ?? SignatureType.WET_SCAN;
          d.signatures.push({
            id: newId("SIG"),
            signer_name: bridgeParsed.signature_name,
            signer_role: "Applicant / Signatory",
            signature_type: sigType,
            verification_status:
              sigType === SignatureType.WET_SCAN ? "wet_scan_evidence" : "unverified_record",
            signed_at: bridgeParsed.signature_date
              ? `${bridgeParsed.signature_date}T00:00:00.000Z`
              : new Date().toISOString(),
            document_ref_id: null,
            certificate_info: null,
            notes: "Extracted from scanned application form",
          });
        }
      }
      if (bridgeIntel.permit_numbers.length > 0 && d.processes[0] && !d.processes[0].permit_number) {
        d.processes[0].permit_number = bridgeIntel.permit_numbers[0];
      }
      return d;
    });
    flash("ok", `Applied ${bridgeParsed.matched_fields.length} mapped field(s). Save to re-validate.`);
  };

  const handleInspectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/extract", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Extraction failed");
      setExtracted(data.info);
      flash("ok", `Verified and inspected ${data.info.filename}`);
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

  const headerPillars: { id: string; label: string; isWorkbench?: boolean }[] = [
    { id: "entrance", label: "Entrance" },
    { id: "identity", label: "Identity" },
    { id: "ecosystem", label: "Ecosystem" },
    { id: "light-realm", label: "Light Realm" },
    { id: "workbench", label: "Workbench", isWorkbench: true },
  ];

  const workspaceTabs: { id: ActiveTab; label: string; count?: number }[] = [
    { id: "overview", label: "Overview" },
    { id: "bridge", label: "Scan Bridge" },
    { id: "workflow", label: "Workflow", count: packet?.tasks?.filter((t) => t.status !== "completed").length },
    {
      id: "entities",
      label: "Entities",
      count: packet ? packet.applicants.length + packet.processes.length : undefined,
    },
    { id: "documents", label: "Documents", count: packet?.documents.length },
    { id: "signatures", label: "Signatures", count: packet?.signatures.length },
    { id: "validation", label: "Validation", count: validation?.issues.length },
    { id: "gis", label: "GIS & CEQ" },
    { id: "analytics", label: "Analytics" },
    { id: "manifest", label: "Manifest" },
    { id: "extractor", label: "Inspector" },
  ];

  const errorCount = validation?.issues.filter((i) => i.level === "error").length ?? 0;
  const warningCount = validation?.issues.filter((i) => i.level === "warning").length ?? 0;

  return (
    <div className="min-h-screen bg-[#030509] text-[#F4F3EF] flex flex-col">
      {/* Subtle Celestial Scroll Progress Indicator */}
      <div
        className="cd-scroll-progress"
        style={{ transform: `scaleX(${scrollProgress})` }}
        aria-hidden="true"
      />

      {/* Top Bar Contract: Transparent Midnight Glass, 3 zones separated by gap-8 */}
      <header className="cd-glass-header sticky top-0 z-40">
        <div className="max-w-[1440px] mx-auto px-6 h-[68px] flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setViewMode("showcase");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="inline-flex items-center gap-3 font-display text-lg font-medium tracking-[0.16em] text-[#F4F3EF] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CloudDynastyEmblem size={24} />
            <span>CLOUD DYNASTY</span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium tracking-[0.06em]">
            {headerPillars.map((item) => {
              const isActive = item.isWorkbench
                ? viewMode === "workbench"
                : viewMode === "showcase" && item.id === "entrance";
              return (
                <button
                  key={item.id}
                  type="button"
                  data-active={isActive ? "true" : "false"}
                  onClick={() =>
                    item.isWorkbench ? enterWorkbench() : navigatePillar(item.id)
                  }
                  className="cd-nav-link whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {viewMode === "showcase" ? (
              <button
                type="button"
                onClick={() => enterWorkbench("overview")}
                className="cd-btn-metallic inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-[10px] tracking-[0.05em] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Enter Workbench
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="cd-btn-metallic inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-[10px] tracking-[0.05em] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#C8A96B]" />
                New Packet
              </button>
            )}
          </div>
        </div>
      </header>

      {notice && (
        <div className="max-w-[1440px] w-full mx-auto px-6 pt-3">
          <div
            className={`px-4 py-2.5 rounded-[12px] border text-xs flex items-center justify-between ${
              notice.kind === "ok"
                ? "bg-emerald-950/50 border-emerald-700/60 text-emerald-200"
                : "bg-rose-950/60 border-rose-700/60 text-rose-200"
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
              className="ml-3 opacity-75 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {viewMode === "showcase" ? (
        <CloudDynastyShowcase
          packets={summaries}
          onEnterWorkbench={enterWorkbench}
          onNewPacket={() => setShowNewModal(true)}
          onResetDemo={async () => {
            await handleResetDemo();
            setViewMode("workbench");
          }}
        />
      ) : (
        <>
      {/* Workspace shell */}
      <div className="max-w-[1440px] w-full mx-auto px-6 py-8 flex-1 grid grid-cols-1 lg:grid-cols-[276px_1fr] gap-6 items-start">
        {/* Sidebar: Packet Library */}
        <aside className="cd-surface overflow-hidden">
          <div className="p-4 border-b border-[#252F3D] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-[#D9E0E8]">Packet Library</h2>
              <div className="flex items-center gap-3">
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
                  className="inline-flex items-center gap-1 text-xs text-[#AAB7C8] hover:text-[#F4F3EF] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3 h-3" />
                  Import
                </button>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  disabled={busy}
                  className="inline-flex items-center gap-1 text-xs text-[#AAB7C8] hover:text-[#F4F3EF] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3 h-3" />
                  Demo
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8A9BB5] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search packets or jurisdiction"
                aria-label="Search packets"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352] text-[#F4F3EF] placeholder:text-[#6E809E] focus:border-[#C8A96B]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="w-full px-2.5 py-1.5 text-xs rounded bg-[#030509] border border-[#243352] text-[#D9E0E8] focus:border-[#C8A96B]"
            >
              <option value="all">All statuses ({summaries.length})</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {formatLabel(s)}
                </option>
              ))}
            </select>
          </div>

          <div className="divide-y divide-[#141F36] max-h-[65vh] overflow-y-auto">
            {loadingList ? (
              <div className="p-4 space-y-3">
                <div className="h-4 w-24 bg-[#111C33] rounded" />
                <div className="h-3.5 w-full bg-[#111C33] rounded" />
                <div className="h-3 w-2/3 bg-[#111C33] rounded" />
              </div>
            ) : filteredSummaries.length === 0 ? (
              <div className="p-5 text-xs text-[#AAB7C8] space-y-2">
                <p>No matching packets.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("all");
                  }}
                  className="text-[#C8A96B] hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              filteredSummaries.map((item) => {
                const isSelected = item.packet_id === activeId;
                return (
                  <button
                    key={item.packet_id}
                    type="button"
                    onClick={() => loadPacket(item.packet_id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      isSelected ? "bg-[#111E38]" : "hover:bg-[#0C1629]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono-code">
                      <span className="text-[#C8A96B] truncate">{item.packet_id}</span>
                      <span className={`${statusTextColor(item.status)} capitalize whitespace-nowrap shrink-0`}>
                        {formatLabel(item.status)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-[#F4F3EF] leading-snug line-clamp-2">
                      {item.project_title || item.title}
                    </p>
                    <p className="mt-1 text-xs text-[#AAB7C8] truncate">
                      {item.jurisdiction || "Jurisdiction unspecified"}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] font-mono-code text-[#8A9BB5]">
                      <span>{item.validation.completeness_pct}% complete</span>
                      <span className={item.validation.valid ? "text-emerald-400" : "text-rose-400"}>
                        {item.validation.valid ? "Valid" : `${item.validation.errors} err`}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="min-w-0 space-y-5">
          {tab === "analytics" ? (
            <div className="cd-surface p-6">
              <AnalyticsPanel />
            </div>
          ) : !packet ? (
            <div className="cd-surface p-12 text-center space-y-3">
              <h2 className="font-display text-3xl font-semibold text-[#F4F3EF] headline-balance">
                Structured permit application packet layer
              </h2>
              <p className="text-sm text-[#AAB7C8] max-w-lg mx-auto leading-relaxed">
                Bridge scanned attachments and wet-signed forms into CEQ-compatible, machine-readable
                data packages portable as JSON, GeoJSON, or .ppk.zip containers.
              </p>
              <div className="pt-2 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowNewModal(true)}
                  className="cd-btn-metallic px-5 py-2.5 text-xs font-semibold rounded-[12px] cursor-pointer"
                >
                  Create Packet
                </button>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="px-4 py-2 text-xs font-medium rounded-[12px] border border-[#252F3D] text-[#D9E0E8] hover:border-[#C8A96B]/60 cursor-pointer"
                >
                  Load Demo Packet
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Active Packet Header */}
              <div className="cd-surface p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#AAB7C8]">
                      <span className="font-mono-code text-[#C8A96B]">
                        {packet.manifest.packet_id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`${statusTextColor(packet.manifest.status)} capitalize`}>
                        {formatLabel(packet.manifest.status)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-code">
                        Schema v{packet.manifest.schema_version ?? "1.1.0"}
                      </span>
                      {dirty && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#D9BD82]">Unsaved changes</span>
                        </>
                      )}
                    </div>
                    <h1 className="font-display text-3xl font-semibold text-[#F4F3EF] leading-tight headline-balance">
                      {packet.manifest.title}
                    </h1>
                    <p className="text-xs text-[#AAB7C8]">
                      {packet.manifest.jurisdiction || "Jurisdiction unspecified"}
                      <span aria-hidden="true" className="mx-2">·</span>
                      {packet.manifest.assigned_reviewer || "Unassigned"}
                      <span aria-hidden="true" className="mx-2">·</span>
                      Cloud Dynasty
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={busy || !dirty}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded bg-[#C8A96B] hover:bg-[#D7BA7F] text-[#030509] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save Packet
                    </button>
                    <a
                      href={`/api/packets/${encodeURIComponent(packet.manifest.packet_id)}/export/json`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded border border-[#2A3B5E] bg-[#0D172B] hover:border-[#C8A96B]/60 text-[#D9E0E8] whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      JSON
                    </a>
                    <a
                      href={`/api/packets/${encodeURIComponent(packet.manifest.packet_id)}/export/zip`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded border border-[#315D91] bg-[#315D91]/20 hover:bg-[#315D91]/35 text-[#F4F3EF] whitespace-nowrap shrink-0"
                    >
                      <FileArchive className="w-3.5 h-3.5" />
                      .ppk.zip
                    </a>
                    {confirmDeleteId === packet.manifest.packet_id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeletePacket(packet.manifest.packet_id)}
                          disabled={busy}
                          className="px-3 py-2 text-xs font-semibold rounded bg-rose-700 hover:bg-rose-600 text-white whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-2 text-xs rounded border border-[#2A3B5E] text-[#D9E0E8] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(packet.manifest.packet_id)}
                        disabled={busy}
                        aria-label="Delete packet"
                        className="inline-flex items-center justify-center p-2 rounded border border-[#2A3B5E] hover:border-rose-500/70 hover:text-rose-300 text-[#AAB7C8] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Summary row */}
                <div className="mt-5 pt-4 border-t border-[#16223B] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <p className="text-[#8A9BB5]">Validation</p>
                    <p
                      className={`mt-1 font-mono-code font-medium ${
                        validation?.valid ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {validation?.valid ? "Pass" : "Fail"} · {errorCount} err · {warningCount} warn
                    </p>
                  </div>
                  <div>
                    <p className="text-[#8A9BB5]">Completeness</p>
                    <p className="mt-1 font-mono-code font-medium text-[#C8A96B]">
                      {validation?.completeness_pct ?? 0}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[#8A9BB5]">Documents & Scans</p>
                    <p className="mt-1 font-mono-code font-medium text-[#F4F3EF]">
                      {packet.documents.length} refs · {packet.attachments.length} attached
                    </p>
                  </div>
                  <div>
                    <p className="text-[#8A9BB5]">Signatures</p>
                    <p className="mt-1 font-mono-code font-medium text-[#F4F3EF]">
                      {packet.signatures.length} recorded
                    </p>
                  </div>
                </div>
              </div>

              {/* Workspace Tabs */}
              <div className="flex flex-wrap gap-1 border-b border-[#252F3D] pb-1">
                {workspaceTabs.map((t) => {
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTab(t.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? "text-[#F4F3EF] border-[#C8A96B]"
                          : "text-[#AAB7C8] border-transparent hover:text-[#F4F3EF]"
                      }`}
                    >
                      <span>{t.label}</span>
                      {t.count !== undefined && t.count > 0 && (
                        <span className="font-mono-code text-[11px] text-[#929CAB]">
                          {t.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Tab Content Surface */}
              <div className="cd-surface p-6">
                {tab === "overview" && (
                  <div className="space-y-8">
                    <div>
                      <h2 className="text-sm font-semibold text-[#F4F3EF] mb-4">Packet Manifest</h2>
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
                            className="mt-1.5 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Rule Profile</span>
                          <select
                            value={packet.manifest.rule_profile ?? "default"}
                            onChange={(e) =>
                              mutatePacket((d) => {
                                d.manifest.rule_profile = e.target.value;
                                return d;
                              })
                            }
                            className="mt-1.5 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
                          >
                            {Object.values(RULE_PROFILES).map((rp) => (
                              <option key={rp.id} value={rp.id}>
                                {rp.label}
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
                            className="mt-1.5 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Assigned Reviewer</span>
                          <input
                            type="text"
                            value={packet.manifest.assigned_reviewer ?? ""}
                            onChange={(e) =>
                              mutatePacket((d) => {
                                d.manifest.assigned_reviewer = e.target.value || null;
                                return d;
                              })
                            }
                            className="mt-1.5 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-[#18243E]">
                      <h2 className="text-sm font-semibold text-[#F4F3EF] mb-4">
                        Project Details (CEQ Entity 1)
                      </h2>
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
                            className="mt-1.5 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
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
                            className="mt-1.5 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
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
                            className="mt-1.5 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Location / Address</span>
                          <input
                            type="text"
                            value={packet.project.location_description ?? ""}
                            onChange={(e) =>
                              mutatePacket((d) => {
                                d.project.location_description = e.target.value || null;
                                return d;
                              })
                            }
                            className="mt-1.5 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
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
                            className="mt-1.5 w-full px-3 py-2 text-sm font-mono-code rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Latitude (WGS84)</span>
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
                            className="mt-1.5 w-full px-3 py-2 text-sm font-mono-code rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs text-[#AAB7C8]">Longitude (WGS84)</span>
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
                            className="mt-1.5 w-full px-3 py-2 text-sm font-mono-code rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-[#18243E]">
                      <h2 className="text-sm font-semibold text-[#F4F3EF] mb-3">Packet Notes</h2>
                      <div className="divide-y divide-[#152038] mb-3">
                        {packet.notes.map((n, idx) => (
                          <div
                            key={idx}
                            className="py-2.5 flex items-start justify-between gap-4 text-sm text-[#D9E0E8]"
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
                              aria-label="Remove note"
                              className="text-[#8A9BB5] hover:text-rose-400 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Add packet note"
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          className="flex-1 px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352]"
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
                          className="px-4 py-2 text-xs font-medium rounded border border-[#2A3B5E] bg-[#0D172B] hover:border-[#C8A96B]/60 text-[#F4F3EF] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Add Note
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {tab === "bridge" && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <h2 className="text-lg font-semibold text-[#F4F3EF]">
                          Document Intelligence & Scan Bridge
                        </h2>
                        <p className="mt-1 text-xs text-[#AAB7C8] max-w-2xl">
                          Deterministic extraction runs locally with confidence and human-review flags.
                          Run AI Document Analysis for deeper extraction via the server-side model.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <input
                          ref={bridgeFileRef}
                          type="file"
                          accept=".txt"
                          onChange={handleLoadBridgeFile}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => bridgeFileRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded border border-[#2A3B5E] bg-[#0D172B] hover:border-[#C8A96B]/60 text-[#D9E0E8] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Load Text Scan
                        </button>
                        <button
                          type="button"
                          onClick={handleAiAnalyzeDoc}
                          disabled={aiBusy || !bridgeText.trim()}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded bg-[#315D91] hover:bg-[#3A6BA6] text-white whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          {aiBusy ? "Analyzing…" : "Run AI Analysis"}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                      <div className="flex flex-col space-y-2">
                        <div className="flex items-center justify-between text-xs text-[#AAB7C8]">
                          <span className="font-medium text-[#D9E0E8]">{bridgeFilename}</span>
                          <span className="font-mono-code">
                            Quality {bridgeIntel.quality_score}/100 ·{" "}
                            {bridgeIntel.needs_human_review ? "Review recommended" : "Clear"}
                          </span>
                        </div>
                        <textarea
                          value={bridgeText}
                          onChange={(e) => setBridgeText(e.target.value)}
                          rows={13}
                          className="flex-1 w-full p-4 rounded bg-[#030509] border border-[#243352] font-mono-code text-xs text-[#D9E0E8] leading-relaxed focus:border-[#C8A96B]"
                        />
                      </div>

                      <div className="flex flex-col space-y-3">
                        <div className="flex items-center justify-between text-xs text-[#AAB7C8]">
                          <span className="font-medium text-[#D9E0E8]">
                            Extracted Fields ({formatLabel(bridgeIntel.document_type)})
                          </span>
                          <span className="font-mono-code text-[#C8A96B]">
                            Confidence {Math.round(bridgeIntel.classification_confidence * 100)}%
                          </span>
                        </div>

                        <div className="flex-1 rounded bg-[#030509] border border-[#1E2A44] divide-y divide-[#141F36] text-xs">
                          {[
                            { label: "Jurisdiction", value: bridgeParsed.jurisdiction },
                            { label: "Project Title", value: bridgeParsed.project_title },
                            { label: "Applicant", value: bridgeParsed.applicant_name },
                            { label: "Organization", value: bridgeParsed.applicant_organization },
                            { label: "Location / Address", value: bridgeParsed.address },
                            { label: "Description", value: bridgeParsed.description },
                            {
                              label: "Estimated Value",
                              value:
                                bridgeParsed.estimated_value !== null
                                  ? `$${bridgeParsed.estimated_value.toLocaleString("en-US")}`
                                  : null,
                            },
                            {
                              label: "Permit Numbers",
                              value:
                                bridgeIntel.permit_numbers.length > 0
                                  ? bridgeIntel.permit_numbers.join(", ")
                                  : null,
                            },
                            {
                              label: "Agencies",
                              value:
                                bridgeIntel.agencies.length > 0
                                  ? bridgeIntel.agencies.join(", ")
                                  : null,
                            },
                            {
                              label: "Dates Found",
                              value: bridgeIntel.dates.length > 0 ? bridgeIntel.dates.join(", ") : null,
                            },
                            {
                              label: "Signature",
                              value: bridgeParsed.signature_name
                                ? `${bridgeParsed.signature_name} · ${formatLabel(
                                    bridgeParsed.signature_type ?? SignatureType.WET_SCAN
                                  )}`
                                : null,
                            },
                          ].map((row) => (
                            <div
                              key={row.label}
                              className="px-4 py-2 grid grid-cols-[136px_1fr] gap-3 items-baseline"
                            >
                              <span className="text-[#8A9BB5]">{row.label}</span>
                              <span className={row.value ? "font-mono-code text-[#F4F3EF]" : "text-[#586A87]"}>
                                {row.value || "Not detected"}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={handleApplyBridgeFields}
                            disabled={bridgeParsed.matched_fields.length === 0}
                            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded bg-[#C8A96B] hover:bg-[#D7BA7F] text-[#030509] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                          >
                            Apply to Active Packet
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {aiDocError && (
                      <div className="p-3.5 rounded border border-rose-700/60 bg-rose-950/40 text-xs text-rose-200">
                        {aiDocError}
                      </div>
                    )}

                    {aiDocResult && (
                      <div className="pt-5 border-t border-[#18243E] space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#F4F3EF]">
                            AI Document Analysis (Advisory)
                          </h3>
                          <span className="font-mono-code text-[#C8A96B]">
                            Type: {aiDocResult.document_type} · Confidence{" "}
                            {Math.round(aiDocResult.confidence * 100)}%
                          </span>
                        </div>
                        <p className="text-[#D9E0E8]">{aiDocResult.summary}</p>
                        {aiDocResult.missing_or_unclear.length > 0 && (
                          <p className="text-[#D9BD82]">
                            Missing / unclear: {aiDocResult.missing_or_unclear.join(", ")}
                          </p>
                        )}
                        <p className="text-[#8A9BB5]">{aiDocResult.advisory_notice}</p>
                      </div>
                    )}
                  </div>
                )}

                {tab === "workflow" && (
                  <WorkflowPanel
                    packet={packet}
                    busy={busy}
                    onTransition={handleTransition}
                    onAddTask={handleAddTask}
                    onToggleTask={(taskId) =>
                      mutatePacket((d) => {
                        d.tasks = (d.tasks ?? []).map((t) =>
                          t.id === taskId
                            ? { ...t, status: t.status === "completed" ? "open" : "completed" }
                            : t
                        );
                        return d;
                      })
                    }
                    onAddComment={handleAddComment}
                  />
                )}

                {tab === "entities" && (
                  <div className="space-y-8">
                    <div>
                      <h2 className="text-sm font-semibold text-[#F4F3EF] mb-3">
                        Applicants & Sponsors
                      </h2>
                      <div className="overflow-x-auto border border-[#1A253D] rounded mb-4">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#0D172B] text-[#AAB7C8] font-medium">
                            <tr>
                              <th className="px-3.5 py-2.5">ID</th>
                              <th className="px-3.5 py-2.5">Name</th>
                              <th className="px-3.5 py-2.5">Organization</th>
                              <th className="px-3.5 py-2.5">Role</th>
                              <th className="px-3.5 py-2.5">Contact</th>
                              <th className="px-3.5 py-2.5 w-10"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#152038]">
                            {packet.applicants.map((a) => (
                              <tr key={a.id} className="hover:bg-[#0B1426]">
                                <td className="px-3.5 py-2.5 font-mono-code text-[#C8A96B]">{a.id}</td>
                                <td className="px-3.5 py-2.5 font-medium text-[#F4F3EF]">{a.name}</td>
                                <td className="px-3.5 py-2.5 text-[#D9E0E8]">{a.organization || "—"}</td>
                                <td className="px-3.5 py-2.5 text-[#AAB7C8] capitalize">{a.role}</td>
                                <td className="px-3.5 py-2.5 text-[#AAB7C8]">
                                  {[a.email, a.phone].filter(Boolean).join(" · ") || "—"}
                                </td>
                                <td className="px-3.5 py-2.5 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      mutatePacket((d) => {
                                        d.applicants = d.applicants.filter((x) => x.id !== a.id);
                                        return d;
                                      })
                                    }
                                    aria-label={`Remove ${a.name}`}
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
                          placeholder="Full name"
                          value={appForm.name}
                          onChange={(e) => setAppForm({ ...appForm, name: e.target.value })}
                          className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <input
                          type="text"
                          placeholder="Organization"
                          value={appForm.organization}
                          onChange={(e) => setAppForm({ ...appForm, organization: e.target.value })}
                          className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <input
                          type="text"
                          placeholder="Email"
                          value={appForm.email}
                          onChange={(e) => setAppForm({ ...appForm, email: e.target.value })}
                          className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <select
                          value={appForm.role}
                          onChange={(e) => setAppForm({ ...appForm, role: e.target.value })}
                          className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
                        >
                          <option value="applicant">Applicant</option>
                          <option value="agent">Agent</option>
                          <option value="owner">Owner</option>
                          <option value="contractor">Contractor</option>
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
                          className="px-4 py-2 text-xs font-medium rounded bg-[#315D91] hover:bg-[#3A6BA6] text-white whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Add Applicant
                        </button>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-[#18243E]">
                      <h2 className="text-sm font-semibold text-[#F4F3EF] mb-3">
                        Processes (CEQ Entity 2)
                      </h2>
                      <div className="overflow-x-auto border border-[#1A253D] rounded mb-4">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#0D172B] text-[#AAB7C8] font-medium">
                            <tr>
                              <th className="px-3.5 py-2.5">ID</th>
                              <th className="px-3.5 py-2.5">Process Type</th>
                              <th className="px-3.5 py-2.5">Permit #</th>
                              <th className="px-3.5 py-2.5">Lead Agency</th>
                              <th className="px-3.5 py-2.5">Status</th>
                              <th className="px-3.5 py-2.5 w-10"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#152038]">
                            {packet.processes.map((p) => (
                              <tr key={p.id} className="hover:bg-[#0B1426]">
                                <td className="px-3.5 py-2.5 font-mono-code text-[#C8A96B]">{p.id}</td>
                                <td className="px-3.5 py-2.5 font-medium text-[#F4F3EF]">{p.process_type}</td>
                                <td className="px-3.5 py-2.5 font-mono-code text-[#D9E0E8]">
                                  {p.permit_number || "—"}
                                </td>
                                <td className="px-3.5 py-2.5 text-[#AAB7C8]">{p.lead_agency || "—"}</td>
                                <td className="px-3.5 py-2.5 font-mono-code text-[#8AB4E8]">{p.status}</td>
                                <td className="px-3.5 py-2.5 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      mutatePacket((d) => {
                                        d.processes = d.processes.filter((x) => x.id !== p.id);
                                        return d;
                                      })
                                    }
                                    aria-label={`Remove ${p.process_type}`}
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
                          className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <input
                          type="text"
                          placeholder="Permit number (optional)"
                          value={procForm.permit_number}
                          onChange={(e) => setProcForm({ ...procForm, permit_number: e.target.value })}
                          className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <input
                          type="text"
                          placeholder="Lead agency"
                          value={procForm.lead_agency}
                          onChange={(e) => setProcForm({ ...procForm, lead_agency: e.target.value })}
                          className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <input
                          type="text"
                          placeholder="Status"
                          value={procForm.status}
                          onChange={(e) => setProcForm({ ...procForm, status: e.target.value })}
                          className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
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
                                permit_number: procForm.permit_number.trim() || null,
                              });
                              return d;
                            });
                            setProcForm({ process_type: "", process_family: "", lead_agency: "", status: "initiated", permit_number: "" });
                          }}
                          className="px-4 py-2 text-xs font-medium rounded bg-[#315D91] hover:bg-[#3A6BA6] text-white whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Add Process
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {tab === "documents" && (
                  <div className="space-y-8">
                    <form onSubmit={handleAttachFile} className="space-y-3 pb-6 border-b border-[#18243E]">
                      <div>
                        <h2 className="text-sm font-semibold text-[#F4F3EF]">
                          Attach Verified Document
                        </h2>
                        <p className="mt-1 text-xs text-[#AAB7C8]">
                          Enforces format allowlist and magic-byte verification, computes SHA-256 checksum,
                          detects duplicates, and auto-classifies text uploads.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <input
                          ref={attFileRef}
                          type="file"
                          className="text-xs text-[#D9E0E8] file:mr-3 file:py-2 file:px-3 file:rounded file:border-0 file:text-xs file:font-medium file:bg-[#162642] file:text-[#F4F3EF] hover:file:bg-[#1F3559]"
                        />
                        <input
                          type="text"
                          placeholder="Document title (optional)"
                          value={attTitle}
                          onChange={(e) => setAttTitle(e.target.value)}
                          className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
                        />
                        <select
                          value={attType}
                          onChange={(e) => setAttType(e.target.value)}
                          className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
                        >
                          <option value="">Auto-classify type</option>
                          {DOC_TYPE_OPTIONS.map((dt) => (
                            <option key={dt} value={dt}>
                              {formatLabel(dt)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-5 text-xs text-[#D9E0E8]">
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={attScanned}
                              onChange={(e) => setAttScanned(e.target.checked)}
                            />
                            Scanned document
                          </label>
                          <label className="inline-flex items-center gap-2 cursor-pointer">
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
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded bg-[#C8A96B] hover:bg-[#D7BA7F] text-[#030509] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Verify & Attach
                        </button>
                      </div>
                    </form>

                    <div className="divide-y divide-[#152038]">
                      {packet.documents.map((doc) => {
                        const linkedAtt = packet.attachments.find((a) => a.document_ref_id === doc.id);
                        return (
                          <div key={doc.id} className="py-4 first:pt-0">
                            <div className="flex items-start justify-between gap-4">
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2 text-xs text-[#AAB7C8]">
                                  <span className="font-mono-code text-[#C8A96B]">{doc.id}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="capitalize">{formatLabel(doc.document_type)}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono-code">v{doc.version ?? 1}</span>
                                  {doc.duplicate_of_id && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-[#D9BD82]">
                                        Duplicate of {doc.duplicate_of_id}
                                      </span>
                                    </>
                                  )}
                                  {doc.needs_human_review && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-[#D9BD82]">Human review</span>
                                    </>
                                  )}
                                </div>
                                <p className="text-sm font-medium text-[#F4F3EF]">{doc.title}</p>
                                <p className="text-xs text-[#AAB7C8]">
                                  {doc.file_name || "No filename"}
                                  {doc.page_count ? ` · ~${doc.page_count} page(s)` : ""}
                                  {` · OCR ${doc.ocr_status}`}
                                  {doc.quality_score !== null && doc.quality_score !== undefined
                                    ? ` · Quality ${doc.quality_score}/100`
                                    : ""}
                                  {linkedAtt ? ` · ${linkedAtt.size_bytes} bytes` : ""}
                                </p>
                                {doc.checksum_sha256 && (
                                  <p className="font-mono-code text-[11px] text-[#8A9BB5] break-all">
                                    SHA-256: {doc.checksum_sha256}
                                  </p>
                                )}
                                {doc.extracted_text_preview && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setBridgeText(doc.extracted_text_preview ?? "");
                                      setBridgeFilename(doc.file_name || "scanned_form.txt");
                                      setTab("bridge");
                                    }}
                                    className="text-xs text-[#C8A96B] hover:underline cursor-pointer pt-1"
                                  >
                                    Open in Scan Bridge
                                  </button>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  mutatePacket((d) => {
                                    d.documents = d.documents.filter((x) => x.id !== doc.id);
                                    d.attachments = d.attachments.filter((a) => a.document_ref_id !== doc.id);
                                    return d;
                                  })
                                }
                                aria-label={`Remove ${doc.title}`}
                                className="text-[#8A9BB5] hover:text-rose-400 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-6 border-t border-[#18243E] grid grid-cols-1 md:grid-cols-4 gap-2">
                      <input
                        type="text"
                        placeholder="Metadata reference title"
                        value={docForm.title}
                        onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
                        className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
                      />
                      <select
                        value={docForm.document_type}
                        onChange={(e) =>
                          setDocForm({ ...docForm, document_type: e.target.value as DocumentType })
                        }
                        className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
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
                        className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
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
                              description: null,
                              file_name: docForm.file_name.trim() || null,
                              mime_type: null,
                              page_count: null,
                              checksum_sha256: null,
                              is_scanned: docForm.is_scanned,
                              ocr_status: "not_attempted",
                              extracted_text_preview: null,
                              keywords: [],
                              publication_date: null,
                              version: 1,
                              needs_human_review: false,
                            });
                            return d;
                          });
                          setDocForm({ title: "", document_type: DocumentType.SITE_PLAN, file_name: "", is_scanned: false });
                        }}
                        className="px-4 py-2 text-xs font-medium rounded bg-[#315D91] hover:bg-[#3A6BA6] text-white whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Add Reference
                      </button>
                    </div>
                  </div>
                )}

                {tab === "signatures" && (
                  <div className="space-y-6">
                    <p className="text-xs text-[#AAB7C8]">
                      Signature records track electronic attestations, wet-signed scan evidence, and optional local X.509 cryptographic verification.
                      Agency root CA trust chains require <span className="font-mono-code text-[#C8A96B]">PKI_TRUSTED_CA_PEM</span> or a supplied CA certificate.
                    </p>
                    <div className="divide-y divide-[#152038]">
                      {packet.signatures.map((sig) => (
                        <div key={sig.id} className="py-3.5 first:pt-0 flex items-start justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#AAB7C8]">
                              <span className="font-mono-code text-[#C8A96B]">{sig.id}</span>
                              <span aria-hidden="true">·</span>
                              <span className="capitalize text-[#8AB4E8]">{formatLabel(sig.signature_type)}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-code text-[#D9BD82]">
                                {formatLabel(sig.verification_status ?? "unverified_record")}
                              </span>
                            </div>
                            <p className="text-sm font-medium text-[#F4F3EF]">{sig.signer_name}</p>
                            <p className="text-xs text-[#AAB7C8]">{sig.signer_role}</p>
                            {sig.notes && <p className="text-xs text-[#D9E0E8]">{sig.notes}</p>}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              mutatePacket((d) => {
                                d.signatures = d.signatures.filter((x) => x.id !== sig.id);
                                return d;
                              })
                            }
                            aria-label={`Remove signature by ${sig.signer_name}`}
                            className="text-[#8A9BB5] hover:text-rose-400 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="pt-5 border-t border-[#18243E] grid grid-cols-1 md:grid-cols-5 gap-2">
                      <input
                        type="text"
                        placeholder="Signer name"
                        value={sigForm.signer_name}
                        onChange={(e) => setSigForm({ ...sigForm, signer_name: e.target.value })}
                        className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
                      />
                      <input
                        type="text"
                        placeholder="Role"
                        value={sigForm.signer_role}
                        onChange={(e) => setSigForm({ ...sigForm, signer_role: e.target.value })}
                        className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
                      />
                      <select
                        value={sigForm.signature_type}
                        onChange={(e) => setSigForm({ ...sigForm, signature_type: e.target.value as SignatureType })}
                        className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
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
                        className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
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
                              verification_status:
                                sigForm.signature_type === SignatureType.WET_SCAN ||
                                sigForm.signature_type === SignatureType.NOTARIZED_SCAN
                                  ? "wet_scan_evidence"
                                  : sigForm.signature_type === SignatureType.DIGITAL_CERTIFICATE
                                    ? "pending_pki_verification"
                                    : "unverified_record",
                              signed_at: new Date().toISOString(),
                              document_ref_id: null,
                              certificate_info: null,
                              notes: sigForm.notes.trim() || null,
                            });
                            return d;
                          });
                          setSigForm({ signer_name: "", signer_role: "", signature_type: SignatureType.ELECTRONIC, notes: "" });
                        }}
                        className="px-4 py-2 text-xs font-medium rounded bg-[#315D91] hover:bg-[#3A6BA6] text-white whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Add Signature
                      </button>
                    </div>

                    <SecurityTrustPanel
                      packet={packet}
                      onPacketUpdated={(updated) => setPacket(updated)}
                    />
                  </div>
                )}

                {tab === "validation" && validation && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#18243E]">
                      <div className="text-sm font-medium text-[#F4F3EF]">
                        Rule Profile: <span className="font-mono-code text-[#C8A96B]">{validation.rule_profile}</span>
                        <span className="mx-2 text-[#8A9BB5]" aria-hidden="true">·</span>
                        <span className={validation.valid ? "text-emerald-400 font-mono-code" : "text-rose-400 font-mono-code"}>
                          {validation.valid ? "Pass" : "Fail"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleAiValidatePacket}
                        disabled={aiBusy}
                        className="px-3.5 py-2 text-xs font-semibold rounded bg-[#315D91] hover:bg-[#3A6BA6] text-white whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        {aiBusy ? "Reviewing…" : "Run AI Advisory Review"}
                      </button>
                    </div>

                    {validation.issues.length === 0 ? (
                      <div className="py-4 text-sm text-emerald-300 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        No structural or rule-profile issues detected.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#152038]">
                        {validation.issues.map((issue, i) => (
                          <div key={`${issue.code}-${i}`} className="py-3.5 first:pt-0 flex items-start gap-3">
                            {issueIcon(issue.level)}
                            <div className="text-xs space-y-1">
                              <div className="font-mono-code text-[#F4F3EF]">
                                <span className="capitalize">{issue.level}</span> · {issue.code}
                                {issue.affected_field && (
                                  <span className="ml-2 text-[#8A9BB5]">{issue.affected_field}</span>
                                )}
                              </div>
                              <p className="text-[#D9E0E8]">{issue.message}</p>
                              {issue.suggested_correction && (
                                <p className="text-[#AAB7C8]">Suggestion: {issue.suggested_correction}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {aiValError && (
                      <div className="p-3.5 rounded border border-rose-700/60 bg-rose-950/40 text-xs text-rose-200">
                        {aiValError}
                      </div>
                    )}

                    {aiValResult && (
                      <div className="pt-5 border-t border-[#18243E] space-y-3 text-xs">
                        <h3 className="text-sm font-semibold text-[#F4F3EF]">
                          AI Advisory Findings
                        </h3>
                        <p className="text-[#D9E0E8]">{aiValResult.overall_assessment}</p>
                        <div className="divide-y divide-[#152038]">
                          {aiValResult.findings.map((f, idx) => (
                            <div key={idx} className="py-2.5 space-y-0.5">
                              <div className="font-mono-code text-[#C8A96B]">
                                {f.severity} · {f.code} · {f.field}
                              </div>
                              <p className="text-[#D9E0E8]">{f.message}</p>
                              <p className="text-[#AAB7C8]">Suggestion: {f.suggested_correction}</p>
                            </div>
                          ))}
                        </div>
                        <p className="text-[#8A9BB5]">{aiValResult.advisory_notice}</p>
                      </div>
                    )}
                  </div>
                )}

                {tab === "gis" && (
                  <div className="space-y-8">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="text-sm font-semibold text-[#F4F3EF]">
                            GeoJSON FeatureCollection (EPSG:4326)
                          </h2>
                          <p className="text-xs text-[#AAB7C8]">
                            Site point and optional polygon boundary exported in WGS84 GeoJSON.
                          </p>
                        </div>
                        <a
                          href={`/api/packets/${encodeURIComponent(packet.manifest.packet_id)}/export/geojson`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded border border-[#2A3B5E] hover:border-[#C8A96B]/60 whitespace-nowrap shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Export .geojson
                        </a>
                      </div>
                      <pre className="p-4 rounded bg-[#030509] border border-[#1E2A44] font-mono-code text-xs text-[#D9E0E8] overflow-x-auto max-h-64">
                        {JSON.stringify(geoJson, null, 2)}
                      </pre>
                      <div className="space-y-2">
                        <textarea
                          rows={3}
                          placeholder='Paste GeoJSON Point or closed Polygon to import (e.g. {"type":"Point","coordinates":[-118.24,34.05]})'
                          value={geoInput}
                          onChange={(e) => setGeoInput(e.target.value)}
                          className="w-full p-3 rounded bg-[#030509] border border-[#243352] font-mono-code text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              const imported = parseGeoJsonImport(geoInput);
                              mutatePacket((d) => {
                                if (imported.latitude !== null) d.project.latitude = imported.latitude;
                                if (imported.longitude !== null) d.project.longitude = imported.longitude;
                                if (imported.boundary) d.project.boundary = imported.boundary;
                                return d;
                              });
                              setGeoInput("");
                              flash("ok", "Imported GeoJSON geometry. Save packet to update export.");
                            } catch (err) {
                              flash("error", err instanceof Error ? err.message : "Invalid GeoJSON");
                            }
                          }}
                          className="px-3.5 py-2 text-xs font-medium rounded bg-[#315D91] hover:bg-[#3A6BA6] text-white cursor-pointer"
                        >
                          Import GeoJSON Geometry
                        </button>
                      </div>
                    </div>

                    {ceqView && (
                      <div className="pt-6 border-t border-[#18243E] space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <h2 className="text-sm font-semibold text-[#F4F3EF]">
                            CEQ NEPA & Permitting Data Standard v1.2 Projection
                          </h2>
                          <button
                            type="button"
                            onClick={() => handleCopy("ceq", JSON.stringify(ceqView, null, 2))}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded border border-[#2A3B5E] hover:border-[#C8A96B]/60 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            {copiedKey === "ceq" ? "Copied" : "Copy JSON"}
                          </button>
                        </div>
                        <pre className="p-4 rounded bg-[#030509] border border-[#1E2A44] font-mono-code text-xs text-[#D9E0E8] overflow-x-auto max-h-80">
                          {JSON.stringify(ceqView, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}

                {tab === "manifest" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-sm font-semibold text-[#F4F3EF]">
                        Full PermitPacket Manifest (v{packet.manifest.schema_version ?? "1.1.0"})
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleCopy("manifest", JSON.stringify(packet, null, 2))}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded border border-[#2A3B5E] hover:border-[#C8A96B]/60 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copiedKey === "manifest" ? "Copied" : "Copy JSON"}
                      </button>
                    </div>
                    <pre className="p-4 rounded bg-[#030509] border border-[#1E2A44] font-mono-code text-xs text-[#D9E0E8] overflow-x-auto max-h-[60vh]">
                      {JSON.stringify(packet, null, 2)}
                    </pre>
                  </div>
                )}

                {tab === "extractor" && (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-sm font-semibold text-[#F4F3EF]">
                        Secure File Inspector
                      </h2>
                      <p className="mt-1 text-xs text-[#AAB7C8]">
                        Runs extension allowlist and magic-byte verification, computes SHA-256
                        checksum, PDF page estimate, and text preview.
                      </p>
                    </div>
                    <input
                      ref={extractorFileRef}
                      type="file"
                      onChange={handleInspectFile}
                      className="text-xs text-[#D9E0E8] file:mr-3 file:py-2 file:px-4 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-[#315D91] file:text-white hover:file:bg-[#3A6BA6]"
                    />
                    {!extracted ? (
                      <div className="py-6 text-xs text-[#8A9BB5] flex items-center gap-2">
                        <FileSearch className="w-4 h-4 shrink-0" />
                        Select a file above to verify and inspect it.
                      </div>
                    ) : (
                      <div className="rounded bg-[#030509] border border-[#1E2A44] divide-y divide-[#141F36] text-xs font-mono-code">
                        <div className="px-4 py-2.5 grid grid-cols-[140px_1fr] gap-3">
                          <span className="text-[#8A9BB5]">Filename</span>
                          <span className="text-[#F4F3EF]">{extracted.filename}</span>
                        </div>
                        <div className="px-4 py-2.5 grid grid-cols-[140px_1fr] gap-3">
                          <span className="text-[#8A9BB5]">Size</span>
                          <span className="text-[#F4F3EF]">{extracted.size_bytes} bytes</span>
                        </div>
                        <div className="px-4 py-2.5 grid grid-cols-[140px_1fr] gap-3">
                          <span className="text-[#8A9BB5]">Page estimate</span>
                          <span className="text-[#F4F3EF]">{extracted.page_estimate ?? "—"}</span>
                        </div>
                        <div className="px-4 py-2.5 grid grid-cols-[140px_1fr] gap-3">
                          <span className="text-[#8A9BB5]">OCR status</span>
                          <span className="text-[#F4F3EF]">{extracted.ocr_status}</span>
                        </div>
                        <div className="px-4 py-2.5 grid grid-cols-[140px_1fr] gap-3">
                          <span className="text-[#8A9BB5]">SHA-256</span>
                          <span className="text-[#F4F3EF] break-all">{extracted.sha256}</span>
                        </div>
                        {extracted.text_preview && (
                          <div className="p-4 space-y-2">
                            <span className="text-[#8A9BB5] block">Text preview</span>
                            <pre className="text-[#D9E0E8] whitespace-pre-wrap leading-relaxed">
                              {extracted.text_preview}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </main>
      </div>
      <CloudDynastyFooter
        onOpenWorkbench={() => setTab("overview")}
        onNewPacket={() => setShowNewModal(true)}
      />
        </>
      )}

      {/* Create Packet Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePacket}
            className="w-full max-w-lg cd-surface-elevated p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-[#F4F3EF]">
                New PermitPacket
              </h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                aria-label="Close modal"
                className="text-[#AAB7C8] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="block">
              <span className="text-xs text-[#AAB7C8]">Packet Title</span>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Example Project Permit Application"
                className="mt-1.5 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#AAB7C8]">Project Title</span>
              <input
                type="text"
                required
                value={newProjectTitle}
                onChange={(e) => setNewProjectTitle(e.target.value)}
                placeholder="Phase 1 Infrastructure Upgrade"
                className="mt-1.5 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#AAB7C8]">Project Description</span>
              <textarea
                rows={2}
                value={newProjectDesc}
                onChange={(e) => setNewProjectDesc(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs text-[#AAB7C8]">Primary Applicant</span>
                <input
                  type="text"
                  required
                  value={newApplicant}
                  onChange={(e) => setNewApplicant(e.target.value)}
                  placeholder="Alex Rivera"
                  className="mt-1.5 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
                />
              </label>
              <label className="block">
                <span className="text-xs text-[#AAB7C8]">Jurisdiction</span>
                <input
                  type="text"
                  value={newJurisdiction}
                  onChange={(e) => setNewJurisdiction(e.target.value)}
                  placeholder="Example County, CA"
                  className="mt-1.5 w-full px-3 py-2 text-sm rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-4 py-2 text-xs rounded border border-[#2A3B5E] text-[#D9E0E8] cursor-pointer"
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
