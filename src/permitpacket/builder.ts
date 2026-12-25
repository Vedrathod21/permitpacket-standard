/**
 * PacketBuilder – fluent construction of a PermitPacket.
 */

import {
  type Applicant,
  type Attachment,
  createManifest,
  type DocumentRef,
  DocumentType,
  newId,
  type PacketManifest,
  PacketStatus,
  type PermitPacket,
  type Process,
  type Project,
  type SignatureBlock,
  SignatureType,
  utcNowIso,
} from "./models";

export interface ProjectInput {
  title: string;
  description: string;
  project_type?: string | null;
  sector?: string | null;
  location_description?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  lead_agency?: string | null;
  estimated_value?: number | null;
  start_date?: string | null;
  end_date?: string | null;
}

export interface ApplicantInput {
  name: string;
  organization?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  role?: string;
}

export interface ProcessInput {
  process_type: string;
  process_family?: string | null;
  lead_agency?: string | null;
  status?: string;
  start_date?: string | null;
  target_decision_date?: string | null;
  federal_unique_id?: string | null;
}

export interface DocumentInput {
  title: string;
  document_type?: DocumentType;
  file_name?: string | null;
  is_scanned?: boolean;
  description?: string | null;
  keywords?: string[];
  mime_type?: string | null;
  page_count?: number | null;
  checksum_sha256?: string | null;
  ocr_status?: string;
  extracted_text_preview?: string | null;
  publication_date?: string | null;
}

export interface SignatureInput {
  signer_name: string;
  signer_role: string;
  signature_type?: SignatureType;
  document_ref_id?: string | null;
  certificate_info?: string | null;
  notes?: string | null;
}

export interface AttachmentDataInput {
  original_filename: string;
  document_title: string;
  document_type?: DocumentType;
  is_scanned?: boolean;
  is_primary?: boolean;
  stored_name?: string;
  size_bytes: number;
  checksum_sha256: string;
  mime_type?: string;
  page_count?: number | null;
  ocr_status?: string;
  extracted_text_preview?: string | null;
  content_base64?: string;
}

export function guessMime(filename: string): string {
  const dot = filename.lastIndexOf(".");
  const suffix = dot >= 0 ? filename.slice(dot).toLowerCase() : "";
  const mapping: Record<string, string> = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".tif": "image/tiff",
    ".tiff": "image/tiff",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".txt": "text/plain",
    ".json": "application/json",
  };
  return mapping[suffix] ?? "application/octet-stream";
}

export class PacketBuilder {
  private _manifest: PacketManifest;
  private _project: Project | null = null;
  private _processes: Process[] = [];
  private _applicants: Applicant[] = [];
  private _documents: DocumentRef[] = [];
  private _attachments: Attachment[] = [];
  private _signatures: SignatureBlock[] = [];
  private _custom: Record<string, unknown> = {};
  private _notes: string[] = [];

  constructor(title: string, description = "") {
    this._manifest = createManifest(title, description);
  }

  withJurisdiction(jurisdiction: string): this {
    this._manifest.jurisdiction = jurisdiction;
    return this;
  }

  withPermitType(permitType: string): this {
    this._manifest.permit_type = permitType;
    return this;
  }

  withStatus(status: PacketStatus): this {
    this._manifest.status = status;
    return this;
  }

  withProject(input: ProjectInput): this {
    this._project = {
      id: newId("PROJ"),
      title: input.title,
      description: input.description,
      project_type: input.project_type ?? null,
      sector: input.sector ?? null,
      location_description: input.location_description ?? null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      lead_agency: input.lead_agency ?? null,
      cooperating_agencies: [],
      status: "proposed",
      sponsor: this._applicants[0] ?? null,
      estimated_value: input.estimated_value ?? null,
      start_date: input.start_date ?? null,
      end_date: input.end_date ?? null,
    };
    return this;
  }

  addApplicant(input: ApplicantInput): this {
    const app: Applicant = {
      id: newId("APP"),
      name: input.name,
      organization: input.organization ?? null,
      email: input.email ?? null,
      phone: input.phone ?? null,
      address: input.address ?? null,
      role: input.role ?? "applicant",
    };
    this._applicants.push(app);
    if (this._project && this._project.sponsor === null) {
      this._project.sponsor = app;
    }
    return this;
  }

  addProcess(input: ProcessInput): this {
    this._processes.push({
      id: newId("PROC"),
      process_type: input.process_type,
      process_family: input.process_family ?? null,
      status: input.status ?? "initiated",
      lead_agency: input.lead_agency ?? null,
      start_date: input.start_date ?? null,
      target_decision_date: input.target_decision_date ?? null,
      federal_unique_id: input.federal_unique_id ?? null,
    });
    return this;
  }

  addDocument(input: DocumentInput): this {
    const doc: DocumentRef = {
      id: newId("DOC"),
      document_type: input.document_type ?? DocumentType.OTHER,
      title: input.title,
      description: input.description ?? null,
      file_name: input.file_name ?? null,
      mime_type: input.mime_type ?? null,
      page_count: input.page_count ?? null,
      checksum_sha256: input.checksum_sha256 ?? null,
      is_scanned: input.is_scanned ?? false,
      ocr_status: input.ocr_status ?? "not_attempted",
      extracted_text_preview: input.extracted_text_preview ?? null,
      keywords: input.keywords ?? [],
      publication_date: input.publication_date ?? null,
    };
    this._documents.push(doc);
    return this;
  }

  attachData(input: AttachmentDataInput): this {
    const stored = input.stored_name || input.original_filename;
    const mime = input.mime_type || guessMime(input.original_filename);
    const doc: DocumentRef = {
      id: newId("DOC"),
      document_type: input.document_type ?? DocumentType.SCAN,
      title: input.document_title,
      description: null,
      file_name: stored,
      mime_type: mime,
      page_count: input.page_count ?? null,
      checksum_sha256: input.checksum_sha256,
      is_scanned: input.is_scanned ?? true,
      ocr_status: input.ocr_status ?? "not_attempted",
      extracted_text_preview: input.extracted_text_preview ?? null,
      keywords: [],
      publication_date: null,
    };
    this._documents.push(doc);

    const att: Attachment = {
      id: newId("ATT"),
      document_ref_id: doc.id,
      original_filename: input.original_filename,
      stored_path: `attachments/${stored}`,
      size_bytes: input.size_bytes,
      mime_type: mime,
      uploaded_at: utcNowIso(),
      is_primary: input.is_primary ?? false,
      ...(input.content_base64 ? { content_base64: input.content_base64 } : {}),
    };
    this._attachments.push(att);
    return this;
  }

  addSignature(input: SignatureInput): this {
    this._signatures.push({
      id: newId("SIG"),
      signer_name: input.signer_name,
      signer_role: input.signer_role,
      signature_type: input.signature_type ?? SignatureType.ELECTRONIC,
      signed_at: utcNowIso(),
      document_ref_id: input.document_ref_id ?? null,
      certificate_info: input.certificate_info ?? null,
      notes: input.notes ?? null,
    });
    return this;
  }

  withNote(note: string): this {
    this._notes.push(note);
    return this;
  }

  withCustom(key: string, value: unknown): this {
    this._custom[key] = value;
    return this;
  }

  build(): PermitPacket {
    if (this._project === null) {
      throw new Error("Project is required. Call withProject() first.");
    }
    if (this._applicants.length === 0) {
      throw new Error("At least one applicant is required.");
    }
    return {
      manifest: this._manifest,
      project: this._project,
      processes: this._processes,
      applicants: this._applicants,
      documents: this._documents,
      attachments: this._attachments,
      signatures: this._signatures,
      custom_fields: this._custom,
      notes: this._notes,
    };
  }
}
