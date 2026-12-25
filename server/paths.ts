import path from "node:path";

/**
 * Resolves the writable data directory across local Node.js, containers,
 * and serverless platforms (Vercel's filesystem is read-only except /tmp).
 * Note: /tmp on serverless platforms is ephemeral per function instance.
 */
export function resolveDataRoot(): string {
  const configured = process.env.DATA_DIR?.trim();
  if (configured) {
    return path.resolve(configured);
  }
  if (process.env.VERCEL) {
    return path.join("/tmp", "permitpacket-data");
  }
  return path.join(process.cwd(), "data");
}
