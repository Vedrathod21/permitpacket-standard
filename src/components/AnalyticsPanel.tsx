import React, { useEffect, useState } from "react";
import { Download, ExternalLink, RefreshCw } from "lucide-react";
import type { AnalyticsSummary } from "../permitpacket";

export default function AnalyticsPanel() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/analytics");
      if (!res.ok) throw new Error("Failed to load analytics");
      const json = (await res.json()) as { analytics: AnalyticsSummary };
      setData(json.analytics);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) {
    return <div className="py-8 text-xs text-[#AAB7C8]">Calculating live metrics from stored packets…</div>;
  }

  if (error || !data) {
    return <div className="py-8 text-xs text-rose-300">{error || "No analytics data available."}</div>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#F4F3EF]">Portfolio Analytics</h2>
          <p className="mt-1 text-xs text-[#AAB7C8]">
            Calculated strictly from live PermitPacket records stored on this server.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-[10px] border border-[#252F3D] text-[#D9E0E8] hover:border-[#C8A96B]/60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <a
            href="/api/analytics/export/pdf"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-[10px] border border-[#252F3D] text-[#D9E0E8] hover:border-[#C8A96B]/60 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            PDF Report
          </a>
          <a
            href="/api/analytics/export/csv"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-[10px] bg-[#C8A96B] hover:bg-[#D7BA7F] text-[#030509] whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </a>
          <a
            href="/api/openapi.json"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-[10px] border border-[#315D91] text-[#F4F3EF] hover:bg-[#315D91]/25 whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            OpenAPI 3.1
          </a>
        </div>
      </div>

      {/* Metrics row */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 pb-6 border-b border-[#18243E]">
        <div>
          <p className="text-xs text-[#8A9BB5]">Total Packets</p>
          <p className="mt-1 text-2xl font-mono-code font-semibold text-[#F4F3EF]">
            {data.total_packets}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#8A9BB5]">Validation Pass Rate</p>
          <p className="mt-1 text-2xl font-mono-code font-semibold text-emerald-400">
            {data.validation_pass_rate_pct}%
          </p>
        </div>
        <div>
          <p className="text-xs text-[#8A9BB5]">Avg Completeness</p>
          <p className="mt-1 text-2xl font-mono-code font-semibold text-[#C8A96B]">
            {data.avg_completeness_pct}%
          </p>
        </div>
        <div>
          <p className="text-xs text-[#8A9BB5]">Open Tasks</p>
          <p className="mt-1 text-2xl font-mono-code font-semibold text-[#F4F3EF]">
            {data.open_tasks}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#8A9BB5]">Duplicate Groups</p>
          <p className="mt-1 text-2xl font-mono-code font-semibold text-[#F4F3EF]">
            {data.duplicate_groups}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[#F4F3EF]">Packets by Status</h3>
          <div className="divide-y divide-[#152038]">
            {Object.entries(data.by_status).length === 0 ? (
              <p className="py-2 text-[#8A9BB5]">No records.</p>
            ) : (
              Object.entries(data.by_status).map(([st, count]) => (
                <div key={st} className="py-2 flex items-center justify-between">
                  <span className="capitalize text-[#D9E0E8]">{st.replace(/_/g, " ")}</span>
                  <span className="font-mono-code text-[#F4F3EF]">{count}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[#F4F3EF]">Agency Workload</h3>
          <div className="divide-y divide-[#152038]">
            {data.agency_workload.length === 0 ? (
              <p className="py-2 text-[#8A9BB5]">No agencies assigned.</p>
            ) : (
              data.agency_workload.map((row) => (
                <div key={row.agency} className="py-2 flex items-center justify-between gap-3">
                  <span className="text-[#D9E0E8] truncate">{row.agency}</span>
                  <span className="font-mono-code text-[#F4F3EF] shrink-0">{row.count}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[#F4F3EF]">Validation Findings</h3>
          <div className="divide-y divide-[#152038]">
            {data.validation_issue_counts.length === 0 ? (
              <p className="py-2 text-[#8A9BB5]">No active validation findings.</p>
            ) : (
              data.validation_issue_counts.map((row) => (
                <div key={row.code} className="py-2 flex items-center justify-between gap-3">
                  <span className="font-mono-code text-[#D9E0E8] truncate">{row.code}</span>
                  <span className="font-mono-code text-[#AAB7C8] shrink-0">
                    {row.level} · {row.count}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
