import React from "react";
import { CloudDynastyEmblem } from "./CloudDynastyEmblem";

interface CloudDynastyFooterProps {
  onOpenWorkbench?: () => void;
  onNewPacket?: () => void;
}

export function CloudDynastyFooter({ onOpenWorkbench, onNewPacket }: CloudDynastyFooterProps) {
  return (
    <footer className="bg-[#030509] border-t border-[#252F3D] pt-16 pb-12 px-6">
      <div className="max-w-[1440px] mx-auto space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <CloudDynastyEmblem size={26} />
              <span className="font-display text-xl tracking-[0.14em] text-[#F4F3EF]">
                CLOUD DYNASTY
              </span>
            </div>
            <p className="font-display italic text-xl text-[#D9E0E8] leading-snug max-w-sm">
              Built on Vision, United by Purpose, Defined by Infinity.
            </p>
            <p className="text-xs text-[#929CAB] max-w-md leading-relaxed">
              Infinite Possibilities, One Eternal Dynasty. Enterprise PermitPacket Standard —
              bridging paper attachments and wet-signed reality to CEQ-compatible structured data.
            </p>
          </div>

          <div className="md:col-span-3 space-y-3 text-xs">
            <p className="font-mono-code tracking-[0.16em] text-[#C8A96B]">Platform</p>
            <ul className="space-y-2 text-[#AAB7C8]">
              {onOpenWorkbench && (
                <li>
                  <button
                    type="button"
                    onClick={onOpenWorkbench}
                    className="hover:text-[#F4F3EF] transition-colors cursor-pointer"
                  >
                    Open Workbench
                  </button>
                </li>
              )}
              {onNewPacket && (
                <li>
                  <button
                    type="button"
                    onClick={onNewPacket}
                    className="hover:text-[#F4F3EF] transition-colors cursor-pointer"
                  >
                    Create PermitPacket
                  </button>
                </li>
              )}
              <li>
                <a href="/api/analytics/export/pdf" className="hover:text-[#F4F3EF] transition-colors">
                  Portfolio PDF Report
                </a>
              </li>
              <li>
                <a href="/api/analytics/export/csv" className="hover:text-[#F4F3EF] transition-colors">
                  Portfolio CSV Export
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3 text-xs">
            <p className="font-mono-code tracking-[0.16em] text-[#C8A96B]">Standards & API</p>
            <ul className="space-y-2 text-[#AAB7C8]">
              <li>
                <a
                  href="/api/openapi.json"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#F4F3EF] transition-colors"
                >
                  OpenAPI 3.1 Specification
                </a>
              </li>
              <li>
                <a
                  href="/api/schema/json"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#F4F3EF] transition-colors"
                >
                  Draft 2020-12 JSON Schema
                </a>
              </li>
              <li>
                <a
                  href="/api/capabilities"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#F4F3EF] transition-colors"
                >
                  Server Capabilities
                </a>
              </li>
              <li className="font-mono-code text-[#929CAB]">
                Schema v1.1.0 · REST /api/v1
              </li>
            </ul>
          </div>
        </div>

        {/* Monumental Dynasty Wordmark */}
        <div className="pt-8 border-t border-[#182235]">
          <p className="font-display text-center tracking-[0.18em] leading-none cd-gradient-silver-text select-none text-[clamp(2.4rem,8.4vw,7.4rem)]">
            CLOUD DYNASTY
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#929CAB]">
            <span>Beyond Boundaries, Beyond Time.</span>
            <span className="font-mono-code">PermitPacket Standard · Digital Sovereignty</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
