#!/usr/bin/env node
/**
 * PERMITPACKET STANDARD CLI (Cloud Dynasty)
 * Usage:
 *   npm run cli -- validate <packet.json|packet.ppk.zip> [profile]
 *   npm run cli -- ceq <packet.json|packet.ppk.zip>
 *   npm run cli -- geojson <packet.json|packet.ppk.zip>
 *   npm run cli -- seal <packet.json|packet.ppk.zip>
 *   npm run cli -- schema
 *   npm run cli -- info <packet.json|packet.ppk.zip>
 *   npm run cli -- demo <output.json>
 */

import fs from "node:fs";
import path from "node:path";
import {
  buildPermitPacketJsonSchema,
  loadPacketFromJson,
  loadPacketFromZip,
  packetToGeoJson,
  type PermitPacket,
  PacketValidator,
  serializePacketJson,
  toCeqCompatible,
  VERSION,
} from "./permitpacket/index";
import { createDemoPacket } from "./data/demoPacket";
import { computePacketIntegritySeal } from "../server/pki";

async function loadInputPacket(filePath: string): Promise<PermitPacket> {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) {
    throw new Error(`File not found: ${filePath}`);
  }
  if (abs.toLowerCase().endsWith(".zip")) {
    const bytes = new Uint8Array(fs.readFileSync(abs));
    const res = await loadPacketFromZip(bytes);
    return res.packet;
  }
  return loadPacketFromJson(fs.readFileSync(abs, "utf-8"));
}

function printHelp() {
  console.log(`PERMITPACKET STANDARD CLI v${VERSION} (Cloud Dynasty)

Commands:
  validate <file> [profile]   Validate packet JSON or .ppk.zip container
  info <file>                 Print packet summary metadata
  ceq <file>                  Output CEQ-compatible projection JSON
  geojson <file>              Output GeoJSON FeatureCollection
  seal <file>                 Compute canonical SHA-256 packet integrity seal
  schema                      Output Draft 2020-12 JSON Schema
  demo <out.json>             Write the Sunrise Solar Array demo packet
  help                        Show this help text`);
}

async function main() {
  const [, , cmd, arg1, arg2] = process.argv;
  if (!cmd || cmd === "help" || cmd === "--help" || cmd === "-h") {
    printHelp();
    return;
  }

  switch (cmd) {
    case "validate": {
      if (!arg1) throw new Error("Usage: validate <file> [profile]");
      const pkt = await loadInputPacket(arg1);
      const res = new PacketValidator().validate(pkt, arg2);
      console.log(JSON.stringify(res, null, 2));
      if (!res.valid) process.exitCode = 1;
      break;
    }
    case "info": {
      if (!arg1) throw new Error("Usage: info <file>");
      const pkt = await loadInputPacket(arg1);
      console.log(
        JSON.stringify(
          {
            packet_id: pkt.manifest.packet_id,
            schema_version: pkt.manifest.schema_version,
            title: pkt.manifest.title,
            status: pkt.manifest.status,
            jurisdiction: pkt.manifest.jurisdiction,
            project: pkt.project.title,
            counts: {
              applicants: pkt.applicants.length,
              processes: pkt.processes.length,
              documents: pkt.documents.length,
              attachments: pkt.attachments.length,
              signatures: pkt.signatures.length,
            },
          },
          null,
          2
        )
      );
      break;
    }
    case "ceq": {
      if (!arg1) throw new Error("Usage: ceq <file>");
      const pkt = await loadInputPacket(arg1);
      console.log(JSON.stringify(toCeqCompatible(pkt), null, 2));
      break;
    }
    case "geojson": {
      if (!arg1) throw new Error("Usage: geojson <file>");
      const pkt = await loadInputPacket(arg1);
      console.log(JSON.stringify(packetToGeoJson(pkt), null, 2));
      break;
    }
    case "seal": {
      if (!arg1) throw new Error("Usage: seal <file>");
      const pkt = await loadInputPacket(arg1);
      console.log(JSON.stringify(computePacketIntegritySeal(pkt), null, 2));
      break;
    }
    case "schema": {
      console.log(JSON.stringify(buildPermitPacketJsonSchema(), null, 2));
      break;
    }
    case "demo": {
      if (!arg1) throw new Error("Usage: demo <out.json>");
      const demo = createDemoPacket();
      const outPath = path.resolve(arg1);
      fs.writeFileSync(outPath, serializePacketJson(demo), "utf-8");
      console.log(`Wrote demo packet to ${outPath}`);
      break;
    }
    default:
      throw new Error(`Unknown command "${cmd}". Run "help" for usage.`);
  }
}

main().catch((err) => {
  console.error("CLI Error:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
