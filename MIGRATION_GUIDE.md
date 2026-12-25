# MIGRATION GUIDE (v1.0.0 → v1.1.0)

PERMITPACKET STANDARD v1.1.0 is backward-compatible with v1.0.0 JSON and `.ppk.zip` packets.

## Automatic Migration
- `loadPacketFromJson()` and `loadPacketFromZip()` automatically run `migratePacket()`.
- Missing v1.1.0 fields (`schema_version`, `workflow_history`, `tasks`, `comments`, `audit_log`, `project.crs`, `document.version`, `signature.verification_status`) are populated with safe defaults without modifying existing identifiers or custom fields.

## Breaking Changes
None for v1.0.0 packet payloads. The runtime is now Node.js 22 / TypeScript (`npm run dev` / `npm run build` / `npx tsx tests/permitpacket.test.ts`).
