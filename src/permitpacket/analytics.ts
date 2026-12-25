/**
 * Real-data Analytics & CSV Reporting Engine.
 * Every metric is computed directly from stored PermitPacket records.
 */

import { type PermitPacket } from "./models";
import { detectDuplicateDocuments } from "./intelligence";
import { PacketValidator } from "./validator";

export interface AnalyticsSummary {
  total_packets: number;
  by_status: Record<string, number>;
  valid_packets: number;
  validation_pass_rate_pct: number;
  avg_completeness_pct: number;
  total_documents: number;
  total_attachments: number;
  duplicate_groups: number;
  open_tasks: number;
  agency_workload: { agency: string; count: number }[];
  validation_issue_counts: { code: string; level: string; count: number }[];
}

export function computeAnalytics(packets: PermitPacket[]): AnalyticsSummary {
  const validator = new PacketValidator();
  const byStatus: Record<string, number> = {};
  const agencyMap = new Map<string, number>();
  const issueMap = new Map<string, { level: string; count: number }>();

  let validPackets = 0;
  let completenessSum = 0;
  let totalDocuments = 0;
  let totalAttachments = 0;
  let duplicateGroups = 0;
  let openTasks = 0;

  for (const pkt of packets) {
    const st = pkt.manifest.status;
    byStatus[st] = (byStatus[st] ?? 0) + 1;

    const result = validator.validate(pkt);
    if (result.valid) validPackets += 1;
    completenessSum += result.completeness_pct;

    for (const issue of result.issues) {
      const prev = issueMap.get(issue.code);
      issueMap.set(issue.code, {
        level: issue.level,
        count: (prev?.count ?? 0) + 1,
      });
    }

    totalDocuments += pkt.documents.length;
    totalAttachments += pkt.attachments.length;
    duplicateGroups += detectDuplicateDocuments(pkt).length;
    openTasks += (pkt.tasks ?? []).filter((t) => t.status !== "completed").length;

    const agencies = new Set<string>();
    if (pkt.project.lead_agency) agencies.add(pkt.project.lead_agency);
    for (const proc of pkt.processes) {
      if (proc.lead_agency) agencies.add(proc.lead_agency);
    }
    for (const ag of agencies) {
      agencyMap.set(ag, (agencyMap.get(ag) ?? 0) + 1);
    }
  }

  const total = packets.length;
  return {
    total_packets: total,
    by_status: byStatus,
    valid_packets: validPackets,
    validation_pass_rate_pct: total === 0 ? 0 : Math.round((validPackets / total) * 100),
    avg_completeness_pct: total === 0 ? 0 : Math.round(completenessSum / total),
    total_documents: totalDocuments,
    total_attachments: totalAttachments,
    duplicate_groups: duplicateGroups,
    open_tasks: openTasks,
    agency_workload: Array.from(agencyMap.entries())
      .map(([agency, count]) => ({ agency, count }))
      .sort((a, b) => b.count - a.count),
    validation_issue_counts: Array.from(issueMap.entries())
      .map(([code, data]) => ({ code, level: data.level, count: data.count }))
      .sort((a, b) => b.count - a.count),
  };
}

function csvCell(value: unknown): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportPacketsCsv(packets: PermitPacket[]): string {
  const validator = new PacketValidator();
  const headers = [
    "packet_id",
    "title",
    "status",
    "jurisdiction",
    "permit_type",
    "project_title",
    "lead_agency",
    "latitude",
    "longitude",
    "estimated_value",
    "applicants",
    "processes",
    "documents",
    "attachments",
    "signatures",
    "validation_valid",
    "completeness_pct",
    "errors",
    "warnings",
    "updated_at",
  ];

  const rows = packets.map((pkt) => {
    const res = validator.validate(pkt);
    const errors = res.issues.filter((i) => i.level === "error").length;
    const warnings = res.issues.filter((i) => i.level === "warning").length;
    return [
      pkt.manifest.packet_id,
      pkt.manifest.title,
      pkt.manifest.status,
      pkt.manifest.jurisdiction,
      pkt.manifest.permit_type,
      pkt.project.title,
      pkt.project.lead_agency,
      pkt.project.latitude,
      pkt.project.longitude,
      pkt.project.estimated_value,
      pkt.applicants.length,
      pkt.processes.length,
      pkt.documents.length,
      pkt.attachments.length,
      pkt.signatures.length,
      res.valid,
      res.completeness_pct,
      errors,
      warnings,
      pkt.manifest.updated_at,
    ]
      .map(csvCell)
      .join(",");
  });

  return [headers.join(","), ...rows].join("\n") + "\n";
}
