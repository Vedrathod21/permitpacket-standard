/**
 * Live Portfolio PDF Report Generator (pdfkit).
 * Computes all metrics directly from stored PermitPacket records — zero mock figures.
 */

import PDFDocument from "pdfkit";
import { computeAnalytics, type PermitPacket, VERSION } from "../src/permitpacket/index";

export function generateAnalyticsPdfBuffer(packets: PermitPacket[]): Promise<Buffer> {
  const summary = computeAnalytics(packets);
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: "LETTER" });
    const chunks: Buffer[] = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Header band
    doc.rect(0, 0, doc.page.width, 96).fill("#080F1D");
    doc.fillColor("#C8A96B").fontSize(9).font("Helvetica-Bold").text("CLOUD DYNASTY  ·  PORTFOLIO ANALYTICS REPORT", 48, 28);
    doc.fillColor("#F4F3EF").fontSize(22).font("Times-Bold").text(`PERMITPACKET STANDARD v${VERSION}`, 48, 46);
    doc.fillColor("#AAB7C8").fontSize(9).font("Helvetica").text(`Generated ${new Date().toISOString()} from ${packets.length} stored packet(s)`, 48, 74);

    doc.y = 118;
    doc.fillColor("#080F1D").fontSize(13).font("Times-Bold").text("Portfolio Summary Metrics");
    doc.moveTo(48, doc.y + 2).lineTo(doc.page.width - 48, doc.y + 2).strokeColor("#C8A96B").lineWidth(0.75).stroke();
    doc.moveDown(0.7);

    const kpis: [string, string][] = [
      ["Total Packets", String(summary.total_packets)],
      ["Validation Pass Rate", `${summary.validation_pass_rate_pct}%`],
      ["Average Completeness", `${summary.avg_completeness_pct}%`],
      ["Total Documents", String(summary.total_documents)],
      ["Total Attachments", String(summary.total_attachments)],
      ["Duplicate Groups", String(summary.duplicate_groups)],
      ["Open Review Tasks", String(summary.open_tasks)],
    ];

    doc.font("Helvetica").fontSize(10);
    for (const [label, value] of kpis) {
      doc.fillColor("#445066").text(label, 52, doc.y, { continued: true, width: 240 });
      doc.fillColor("#080F1D").font("Helvetica-Bold").text(value, { align: "left" });
      doc.font("Helvetica").moveDown(0.25);
    }

    doc.moveDown(0.8);
    doc.fillColor("#080F1D").fontSize(13).font("Times-Bold").text("Status Distribution");
    doc.moveTo(48, doc.y + 2).lineTo(doc.page.width - 48, doc.y + 2).strokeColor("#C8A96B").lineWidth(0.75).stroke();
    doc.moveDown(0.6);

    const statusEntries = Object.entries(summary.by_status ?? {});
    if (statusEntries.length === 0) {
      doc.fillColor("#666666").fontSize(9.5).font("Helvetica").text("No packets available.");
    } else {
      for (const [status, count] of statusEntries) {
        doc.fillColor("#222222").fontSize(9.5).font("Helvetica").text(`${status.replace(/_/g, " ")}: `, { continued: true });
        doc.font("Helvetica-Bold").text(String(count));
      }
    }

    doc.moveDown(0.9);
    doc.fillColor("#080F1D").fontSize(13).font("Times-Bold").text("Agency Workload");
    doc.moveTo(48, doc.y + 2).lineTo(doc.page.width - 48, doc.y + 2).strokeColor("#C8A96B").lineWidth(0.75).stroke();
    doc.moveDown(0.6);

    if (summary.agency_workload.length === 0) {
      doc.fillColor("#666666").fontSize(9.5).font("Helvetica").text("No agency assignments recorded.");
    } else {
      for (const row of summary.agency_workload.slice(0, 15)) {
        if (doc.y > 700) doc.addPage();
        doc.fillColor("#222222").fontSize(9.5).font("Helvetica").text(`${row.agency}: `, { continued: true });
        doc.font("Helvetica-Bold").text(`${row.count} process(es)`);
      }
    }

    doc.moveDown(0.9);
    doc.fillColor("#080F1D").fontSize(13).font("Times-Bold").text("Stored Packets");
    doc.moveTo(48, doc.y + 2).lineTo(doc.page.width - 48, doc.y + 2).strokeColor("#C8A96B").lineWidth(0.75).stroke();
    doc.moveDown(0.6);

    for (const pkt of packets.slice(0, 25)) {
      if (doc.y > 700) doc.addPage();
      doc.fillColor("#080F1D").fontSize(9.5).font("Helvetica-Bold").text(`${pkt.manifest.packet_id} — ${pkt.manifest.title}`);
      doc.fillColor("#445066").fontSize(8.5).font("Helvetica").text(
        `Status: ${pkt.manifest.status}  |  Jurisdiction: ${pkt.manifest.jurisdiction ?? "N/A"}  |  Docs: ${pkt.documents.length}  |  Signatures: ${pkt.signatures.length}`
      );
      doc.moveDown(0.35);
    }

    doc.end();
  });
}
