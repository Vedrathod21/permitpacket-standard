import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  FileSearch,
  Globe2,
  KeyRound,
  Layers,
  ShieldCheck,
  Webhook,
} from "lucide-react";
import type { AnalyticsSummary } from "../permitpacket";
import { CloudDynastyFooter } from "./CloudDynastyFooter";
import heroCelestial from "../assets/images/cloud_dynasty_hero_1798172357838.jpg";
import monolithGallery from "../assets/images/cloud_dynasty_monolith_1798172357323.jpg";
import lightRealmPavilion from "../assets/images/cloud_dynasty_light_realm_1798172357051.jpg";

export interface ShowcasePacketItem {
  packet_id: string;
  title: string;
  project_title: string;
  status: string;
  jurisdiction: string | null;
  validation: {
    valid: boolean;
    completeness_pct: number;
    errors: number;
  };
}

interface CloudDynastyShowcaseProps {
  packets: ShowcasePacketItem[];
  onEnterWorkbench: (tab?: string, packetId?: string) => void;
  onNewPacket: () => void;
  onResetDemo: () => void;
}

const PRINCIPLES = [
  {
    index: "I",
    name: "Eternal",
    text: "Built on durable open JSON standards and deterministic rules that outlast transient software cycles.",
  },
  {
    index: "II",
    name: "Celestial",
    text: "Calm spatial clarity across complex multi-agency reviews, deep hierarchies, and archival evidence.",
  },
  {
    index: "III",
    name: "Sovereign",
    text: "Self-contained persistence, cryptographic SHA-256 seals, X.509 verification, and role-governed transitions.",
  },
  {
    index: "IV",
    name: "Intelligent",
    text: "Precision extraction and cross-document checks that keep source provenance and human review paramount.",
  },
];

const ECOSYSTEM_DIVISIONS = [
  {
    id: "bridge",
    index: "01",
    title: "Scan Bridge & OCR",
    description:
      "Transform scanned PDFs, wet-signed forms, and raw attachments into structured manifest candidates with confidence scores and review flags.",
    meta: "FlateDecode PDF · Pluggable OCR",
    span: "md:col-span-2",
    icon: FileSearch,
  },
  {
    id: "validation",
    index: "02",
    title: "Validation Engine",
    description:
      "Jurisdiction-configurable rule profiles and extensible plugins catching missing fields, invalid coordinates, and cross-document conflicts.",
    meta: "Deterministic · Extensible Plugins",
    span: "md:col-span-1",
    icon: ShieldCheck,
  },
  {
    id: "gis",
    index: "03",
    title: "CEQ NEPA & GIS Layer",
    description:
      "Align permit records with CEQ-compatible fields and export spatial geometry cleanly as RFC 7946 GeoJSON.",
    meta: "GeoJSON · Federal Standard",
    span: "md:col-span-1",
    icon: Globe2,
  },
  {
    id: "signatures",
    index: "04",
    title: "Cryptographic Trust",
    description:
      "Canonical manifest SHA-256 integrity seals paired with local X.509 certificate inspection and RSA, ECDSA, and Ed25519 verification.",
    meta: "X.509 · Detached Signatures",
    span: "md:col-span-2",
    icon: KeyRound,
  },
  {
    id: "workflow",
    index: "05",
    title: "State-Machine Review",
    description:
      "Audited lifecycle transitions, review tasks, comments, and RBAC guards preserving a complete immutable record.",
    meta: "RBAC · Audit History",
    span: "md:col-span-1",
    icon: Layers,
  },
  {
    id: "analytics",
    index: "06",
    title: "OpenAPI, Webhooks & Reports",
    description:
      "Versioned /api/v1 REST endpoints, SSRF-safe HMAC-signed outbound webhooks, live CSV exports, and generated PDF portfolio reports.",
    meta: "OpenAPI 3.1 · HMAC-SHA256",
    span: "md:col-span-2",
    icon: Webhook,
  },
];

export function CloudDynastyShowcase({
  packets,
  onEnterWorkbench,
  onNewPacket,
  onResetDemo,
}: CloudDynastyShowcaseProps) {
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/analytics")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.analytics) setAnalytics(data.analytics);
      })
      .catch(() => {
        /* silently keep fallback empty state */
      });
    return () => {
      cancelled = true;
    };
  }, [packets.length]);

  const featuredPackets = packets.slice(0, 4);

  return (
    <div className="bg-[#030509] text-[#F4F3EF]">
      {/* 01 · THE ENTRANCE */}
      <section
        id="entrance"
        className="relative min-h-[86vh] flex items-center overflow-hidden border-b border-[#1A253D]"
      >
        {/* Atmospheric celestial background with safe gradient fallback */}
        <div className="absolute inset-0 bg-[#030509]">
          <img
            src={heroCelestial}
            alt="Celestial clouds above a serene infinite horizon in midnight navy and platinum light"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-80 cd-ambient-drift"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#030509]/70 via-[#030509]/45 to-[#030509]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#030509]/80 via-[#030509]/30 to-transparent" />
        </div>

        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-6 py-24 md:py-32">
          <div className="max-w-3xl space-y-8 cd-enter">
            <p className="font-mono-code text-xs tracking-[0.22em] text-[#C8A96B]">
              01 · The Entrance
            </p>

            <h1 className="font-display font-medium text-[#F4F3EF] leading-[1.03] tracking-[-0.015em] headline-balance text-[clamp(2.85rem,6vw,5.4rem)]">
              We were never made to fit the sky.
              <span className="block italic text-[#D9E0E8] mt-1">
                We were made to redefine infinity.
              </span>
            </h1>

            <div className="h-px w-40 cd-gradient-gold-rule" aria-hidden="true" />

            <p className="text-base md:text-lg text-[#D9E0E8] max-w-xl leading-relaxed font-normal">
              Beyond Boundaries, Beyond Time. Cloud Dynasty presents the PermitPacket Standard —
              an architectural packet layer bridging scanned paper reality to sovereign,
              CEQ-compatible machine-readable truth.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2 cd-enter cd-enter-delay-1">
              <button
                type="button"
                onClick={() => onEnterWorkbench("overview")}
                className="cd-btn-metallic inline-flex items-center gap-2.5 px-7 py-3.5 rounded-[12px] text-xs font-semibold tracking-[0.08em] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Enter Workbench
                <ArrowRight className="w-4 h-4 text-[#C8A96B]" />
              </button>
              <a
                href="#identity"
                className="inline-flex items-center gap-2 px-5 py-3.5 text-xs font-medium tracking-[0.06em] text-[#D9E0E8] hover:text-[#F4F3EF] transition-colors whitespace-nowrap shrink-0"
              >
                Explore the Seven Pillars
                <ArrowUpRight className="w-3.5 h-3.5 text-[#AAB7C8]" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 02 · THE IDENTITY */}
      <section
        id="identity"
        className="cd-cosmic-backdrop border-b border-[#1A253D] py-24 md:py-[120px] px-6"
      >
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 space-y-8 flex flex-col justify-between">
            <div className="space-y-5">
              <p className="font-mono-code text-xs tracking-[0.22em] text-[#C8A96B]">
                02 · The Identity
              </p>
              <h2 className="font-display font-medium text-[#F4F3EF] leading-[1.08] headline-balance text-[clamp(2.2rem,4vw,3.6rem)]">
                The DNA of a Dynasty
              </h2>
              <p className="font-display italic text-2xl text-[#D9E0E8] leading-snug">
                Infinite Possibilities, One Eternal Dynasty.
              </p>
              <p className="text-sm md:text-base text-[#AAB7C8] leading-relaxed max-w-xl">
                Royal in presence, futuristic in execution, and eternal in identity. Every decision
                inside the PermitPacket Standard honors four unchanging principles — precision
                without clutter, sovereignty without lock-in, and clarity across every document.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6 pt-6 border-t border-[#252F3D]">
              {PRINCIPLES.map((item) => (
                <div key={item.name} className="space-y-1.5">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-display italic text-lg text-[#C8A96B]">{item.index}.</span>
                    <h3 className="text-sm font-semibold text-[#F4F3EF] tracking-[0.03em]">
                      {item.name}
                    </h3>
                  </div>
                  <p className="text-xs text-[#929CAB] leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[340px] rounded-[14px] overflow-hidden border border-[#252F3D] bg-[#080F1D]">
              <img
                src={monolithGallery}
                alt="Architectural obsidian basalt gallery framed by brushed platinum and warm gold edge lighting"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 03 · THE EMPIRE */}
      <section
        id="ecosystem"
        className="bg-[#030509] border-b border-[#1A253D] py-24 md:py-[120px] px-6"
      >
        <div className="max-w-[1440px] mx-auto space-y-14">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="space-y-4 max-w-2xl">
              <p className="font-mono-code text-xs tracking-[0.22em] text-[#C8A96B]">
                03 · The Empire
              </p>
              <h2 className="font-display font-medium text-[#F4F3EF] leading-[1.08] headline-balance text-[clamp(2.2rem,4vw,3.6rem)]">
                The Interconnected Ecosystem
              </h2>
              <p className="text-sm md:text-base text-[#AAB7C8] leading-relaxed">
                Six precision divisions engineered into one unified permitting infrastructure.
                Select any division to enter its live workspace directly.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEnterWorkbench("overview")}
              className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.06em] text-[#C8A96B] hover:text-[#F4F3EF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              View full workbench
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {ECOSYSTEM_DIVISIONS.map((div) => {
              const Icon = div.icon;
              return (
                <button
                  key={div.id}
                  type="button"
                  onClick={() => onEnterWorkbench(div.id)}
                  className={`${div.span} cd-surface-elevated text-left p-7 md:p-8 flex flex-col justify-between gap-8 cursor-pointer group`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-4">
                      <span className="font-mono-code text-xs text-[#C8A96B] tracking-[0.14em]">
                        {div.index}
                      </span>
                      <Icon className="w-4 h-4 text-[#AAB7C8] group-hover:text-[#C8A96B] transition-colors" />
                    </div>
                    <h3 className="font-display text-2xl md:text-3xl font-medium text-[#F4F3EF] leading-tight">
                      {div.title}
                    </h3>
                    <p className="text-sm text-[#929CAB] leading-relaxed max-w-xl">
                      {div.description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-4 border-t border-[#252F3D]/80 text-xs">
                    <span className="font-mono-code text-[#AAB7C8]">{div.meta}</span>
                    <span className="inline-flex items-center gap-1 text-[#D9E0E8] group-hover:text-[#C8A96B] transition-colors whitespace-nowrap shrink-0">
                      Open
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 04 · THE CREATION */}
      <section
        id="creation"
        className="bg-[#080F1D] border-b border-[#1A253D] py-24 md:py-[120px] px-6"
      >
        <div className="max-w-[1440px] mx-auto space-y-12">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="space-y-4 max-w-2xl">
              <p className="font-mono-code text-xs tracking-[0.22em] text-[#C8A96B]">
                04 · The Creation
              </p>
              <h2 className="font-display font-medium text-[#F4F3EF] leading-[1.08] headline-balance text-[clamp(2.2rem,4vw,3.6rem)]">
                Ideas Into Structured Reality
              </h2>
              <p className="text-sm md:text-base text-[#AAB7C8] leading-relaxed">
                Live permit packets stored directly on this server. Select a record to inspect its
                scanned forms, validation report, GIS geometry, and SHA-256 integrity seal.
              </p>
            </div>
            <button
              type="button"
              onClick={onNewPacket}
              className="cd-btn-metallic px-5 py-2.5 rounded-[12px] text-xs font-semibold tracking-[0.06em] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Create New Packet
            </button>
          </div>

          {featuredPackets.length === 0 ? (
            <div className="cd-surface p-10 text-center space-y-4">
              <p className="text-sm text-[#AAB7C8]">
                No packets are currently stored. Initialize the Sunrise Solar demo or create your first record.
              </p>
              <button
                type="button"
                onClick={onResetDemo}
                className="px-5 py-2.5 text-xs font-medium rounded-[10px] border border-[#252F3D] text-[#F4F3EF] hover:border-[#C8A96B]/60 cursor-pointer"
              >
                Load Sunrise Solar Demo
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#252F3D] border-t border-b border-[#252F3D]">
              {featuredPackets.map((item) => (
                <button
                  key={item.packet_id}
                  type="button"
                  onClick={() => onEnterWorkbench("overview", item.packet_id)}
                  className="w-full py-6 px-2 text-left grid grid-cols-1 md:grid-cols-12 gap-4 items-center hover:bg-[#101827]/70 transition-colors cursor-pointer group"
                >
                  <div className="md:col-span-3 font-mono-code text-xs text-[#C8A96B]">
                    {item.packet_id}
                  </div>
                  <div className="md:col-span-5 space-y-1">
                    <p className="font-display text-2xl text-[#F4F3EF] leading-tight group-hover:text-[#D9E0E8]">
                      {item.project_title || item.title}
                    </p>
                    <p className="text-xs text-[#929CAB]">
                      {item.jurisdiction || "Jurisdiction unspecified"}
                      <span aria-hidden="true" className="mx-2">·</span>
                      <span className="capitalize">{item.status.replace(/_/g, " ")}</span>
                    </p>
                  </div>
                  <div className="md:col-span-3 font-mono-code text-xs text-[#AAB7C8] md:text-right tabular-nums">
                    {item.validation.completeness_pct}% complete
                    <span aria-hidden="true" className="mx-2">·</span>
                    <span className={item.validation.valid ? "text-emerald-400" : "text-rose-400"}>
                      {item.validation.valid ? "Valid" : `${item.validation.errors} err`}
                    </span>
                  </div>
                  <div className="md:col-span-1 flex md:justify-end text-[#AAB7C8] group-hover:text-[#C8A96B] transition-colors">
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 05 · THE VISION — THE LIGHT REALM */}
      <section
        id="light-realm"
        className="bg-[#F4F3EF] text-[#080F1D] border-b border-[#D9E0E8] py-24 md:py-[128px] px-6"
      >
        <div className="max-w-[1440px] mx-auto space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-8 space-y-5">
              <p className="font-mono-code text-xs tracking-[0.22em] text-[#315D91]">
                A Different Dimension · 05
              </p>
              <h2 className="font-display font-medium text-[#030509] leading-[1.04] headline-balance text-[clamp(2.5rem,5vw,4.4rem)]">
                Not everything extraordinary lives in darkness.
                <span className="block italic text-[#315D91] mt-1">
                  Some things are born in light.
                </span>
              </h2>
            </div>
            <div className="lg:col-span-4 space-y-5">
              <p className="text-sm md:text-base text-[#364152] leading-relaxed">
                A space dedicated to clarity, imagination, and the limitless possibilities of
                creation — where every ambiguous scan becomes legible, verifiable public record.
              </p>
              <button
                type="button"
                onClick={() => onEnterWorkbench("bridge")}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-[12px] bg-[#080F1D] text-[#F4F3EF] hover:bg-[#101827] text-xs font-semibold tracking-[0.08em] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Discover the Vision
                <ArrowUpRight className="w-4 h-4 text-[#C8A96B]" />
              </button>
            </div>
          </div>

          <div className="rounded-[16px] overflow-hidden border border-[#D9E0E8] bg-[#E8E6DF] aspect-[16/8]">
            <img
              src={lightRealmPavilion}
              alt="Sunlit Eternal Ivory travertine architectural pavilion suspended above calm white clouds"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 06 · THE LEGACY */}
      <section
        id="legacy"
        className="bg-[#030509] border-b border-[#1A253D] py-24 md:py-[120px] px-6"
      >
        <div className="max-w-[1440px] mx-auto space-y-12">
          <div className="space-y-4 max-w-2xl">
            <p className="font-mono-code text-xs tracking-[0.22em] text-[#C8A96B]">
              06 · The Legacy
            </p>
            <h2 className="font-display font-medium text-[#F4F3EF] leading-[1.08] headline-balance text-[clamp(2.2rem,4vw,3.6rem)]">
              Stories Measured in Record
            </h2>
            <p className="text-sm md:text-base text-[#AAB7C8] leading-relaxed">
              Every figure below is calculated live from stored PermitPacket records on this server
              — transparent evidence, never vanity telemetry.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 py-8 border-t border-b border-[#252F3D]">
            <div className="space-y-2">
              <p className="font-mono-code text-xs text-[#929CAB]">Stored Packets</p>
              <p className="font-display text-5xl text-[#F4F3EF] tabular-nums">
                {analytics ? analytics.total_packets : packets.length}
              </p>
            </div>
            <div className="space-y-2">
              <p className="font-mono-code text-xs text-[#929CAB]">Validation Pass Rate</p>
              <p className="font-display text-5xl text-[#C8A96B] tabular-nums">
                {analytics ? `${analytics.validation_pass_rate_pct}%` : "—"}
              </p>
            </div>
            <div className="space-y-2">
              <p className="font-mono-code text-xs text-[#929CAB]">Average Completeness</p>
              <p className="font-display text-5xl text-[#D9E0E8] tabular-nums">
                {analytics ? `${analytics.avg_completeness_pct}%` : "—"}
              </p>
            </div>
            <div className="space-y-2">
              <p className="font-mono-code text-xs text-[#929CAB]">Open Review Tasks</p>
              <p className="font-display text-5xl text-[#F4F3EF] tabular-nums">
                {analytics ? analytics.open_tasks : "—"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs">
            <a
              href="/api/analytics/export/pdf"
              className="inline-flex items-center gap-2 text-[#C8A96B] hover:text-[#F4F3EF] transition-colors"
            >
              Download Portfolio PDF Report
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
            <span aria-hidden="true" className="text-[#252F3D]">·</span>
            <button
              type="button"
              onClick={() => onEnterWorkbench("analytics")}
              className="inline-flex items-center gap-2 text-[#AAB7C8] hover:text-[#F4F3EF] transition-colors cursor-pointer"
            >
              Open Full Portfolio Analytics
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* 07 · THE CONNECTION */}
      <section id="connection" className="cd-cosmic-backdrop py-24 md:py-[120px] px-6">
        <div className="max-w-3xl mx-auto text-center space-y-8">
          <p className="font-mono-code text-xs tracking-[0.22em] text-[#C8A96B]">
            07 · The Connection
          </p>
          <h2 className="font-display font-medium text-[#F4F3EF] leading-[1.06] headline-balance text-[clamp(2.4rem,4.6vw,4rem)]">
            Enter the Dynasty
          </h2>
          <p className="font-display italic text-2xl text-[#D9E0E8]">
            The Future Has No Ceiling. Where Vision Becomes Legacy.
          </p>
          <p className="text-sm md:text-base text-[#AAB7C8] max-w-xl mx-auto leading-relaxed">
            Launch the interactive PermitPacket workbench to ingest scans, validate packets against
            CEQ-compatible schemas, inspect X.509 seals, and export sovereign archives.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => onEnterWorkbench("overview")}
              className="cd-btn-metallic inline-flex items-center gap-2.5 px-7 py-3.5 rounded-[12px] text-xs font-semibold tracking-[0.08em] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Workbench
              <ArrowRight className="w-4 h-4 text-[#C8A96B]" />
            </button>
            <button
              type="button"
              onClick={onNewPacket}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-[12px] border border-[#252F3D] hover:border-[#AAB7C8]/60 text-xs font-medium text-[#D9E0E8] hover:text-[#F4F3EF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Create PermitPacket
            </button>
          </div>
        </div>
      </section>

      <CloudDynastyFooter
        onOpenWorkbench={() => onEnterWorkbench("overview")}
        onNewPacket={onNewPacket}
      />
    </div>
  );
}
