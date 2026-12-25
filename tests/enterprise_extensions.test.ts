import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  buildPermitPacketJsonSchema,
  clearValidationPlugins,
  listValidationPlugins,
  PacketBuilder,
  PacketStatus,
  PacketValidator,
  registerValidationPlugin,
  unregisterValidationPlugin,
} from "../src/permitpacket/index";
import { isAllowedWebhookUrl, signWebhookPayload } from "../server/webhooks";
import { generateAnalyticsPdfBuffer } from "../server/reports";
import { createDemoPacket } from "../src/data/demoPacket";

async function run() {
  let passed = 0;

  // 1. Plugin Registry hooks cleanly into PacketValidator
  clearValidationPlugins();
  registerValidationPlugin({
    id: "custom-solar-mw-check",
    name: "Solar Valuation Check",
    version: "1.0.0",
    description: "Warns when renewable energy project lacks estimated_value.",
    profiles: ["renewable_energy_solar"],
    evaluate(pkt) {
      if (pkt.project.estimated_value === null) {
        return [
          {
            level: "warning",
            code: "PLUGIN_MISSING_VALUATION",
            message: "Solar projects should include an estimated project valuation.",
            path: "project.estimated_value",
          },
        ];
      }
      return [];
    },
  });
  assert.equal(listValidationPlugins().length, 1);

  const solarPkt = new PacketBuilder("Plugin Test")
    .withProject({ title: "Test Solar", description: "desc", estimated_value: null })
    .addApplicant({ name: "Alex" })
    .build();
  const validator = new PacketValidator();
  const resSolar = validator.validate(solarPkt, "renewable_energy_solar");
  assert.ok(resSolar.issues.some((i) => i.code === "PLUGIN_MISSING_VALUATION"));
  const resDefault = validator.validate(solarPkt, "default");
  assert.ok(!resDefault.issues.some((i) => i.code === "PLUGIN_MISSING_VALUATION"));
  assert.equal(unregisterValidationPlugin("custom-solar-mw-check"), true);
  assert.equal(listValidationPlugins().length, 0);
  passed++;

  // 2. JSON Schema Draft 2020-12 export
  const schema = buildPermitPacketJsonSchema();
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.ok(schema.required.includes("manifest"));
  assert.ok(schema.required.includes("project"));
  assert.ok(schema.properties.manifest.properties.status.enum.includes(PacketStatus.RESUBMITTED));
  passed++;

  // 3. Webhook SSRF protection & HMAC-SHA256 signing
  assert.equal(isAllowedWebhookUrl("http://127.0.0.1:8080/hook").ok, false);
  assert.equal(isAllowedWebhookUrl("http://localhost/hook").ok, false);
  assert.equal(isAllowedWebhookUrl("http://169.254.169.254/latest/meta-data/").ok, false);
  assert.equal(isAllowedWebhookUrl("https://hooks.example.org/permit").ok, true);
  const sig = signWebhookPayload("test-secret", '{"ok":true}');
  assert.ok(sig.startsWith("sha256=") && sig.length === 71);
  passed++;

  // 4. Live Portfolio PDF report generator produces valid PDF binary
  const pdfBuf = await generateAnalyticsPdfBuffer([createDemoPacket()]);
  assert.ok(pdfBuf.byteLength > 1000);
  assert.equal(pdfBuf.subarray(0, 5).toString("ascii"), "%PDF-");
  passed++;

  // 5. CLI smoke checks (demo, validate, seal, schema)
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ppk-cli-"));
  try {
    const demoFile = path.join(tmpDir, "demo.json");
    execFileSync("npx", ["tsx", "src/cli.ts", "demo", demoFile], { stdio: "ignore" });
    assert.ok(fs.existsSync(demoFile));

    const valOut = JSON.parse(
      execFileSync("npx", ["tsx", "src/cli.ts", "validate", demoFile], { encoding: "utf-8" })
    );
    assert.equal(valOut.valid, true);

    const sealOut = JSON.parse(
      execFileSync("npx", ["tsx", "src/cli.ts", "seal", demoFile], { encoding: "utf-8" })
    );
    assert.equal(sealOut.manifest_sha256.length, 64);

    const schemaOut = JSON.parse(
      execFileSync("npx", ["tsx", "src/cli.ts", "schema"], { encoding: "utf-8" })
    );
    assert.equal(schemaOut.$schema, "https://json-schema.org/draft/2020-12/schema");
    passed++;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log(`PASS: ${passed}/5 Enterprise Extensions tests (plugins, JSON Schema, webhooks, PDF report, CLI) passed.`);
}

run().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
