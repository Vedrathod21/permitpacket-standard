/**
 * Plugin Registry for PERMITPACKET STANDARD.
 * Allows agencies and integrators to register custom validation rules and
 * document-processing hooks without modifying core modules.
 */

import type { PermitPacket } from "./models";
import type { ValidationIssue } from "./validator";

export interface ValidationRulePlugin {
  id: string;
  name: string;
  version: string;
  description: string;
  profiles?: string[]; // Apply to specific rule profiles; omit for all profiles
  evaluate(packet: PermitPacket): ValidationIssue[];
}

export interface PluginSummary {
  id: string;
  name: string;
  version: string;
  description: string;
  profiles: string[];
}

const validationPlugins = new Map<string, ValidationRulePlugin>();

export function registerValidationPlugin(plugin: ValidationRulePlugin): void {
  if (!plugin.id || !plugin.id.trim()) {
    throw new Error("Plugin id is required.");
  }
  validationPlugins.set(plugin.id.trim(), plugin);
}

export function unregisterValidationPlugin(pluginId: string): boolean {
  return validationPlugins.delete(pluginId);
}

export function clearValidationPlugins(): void {
  validationPlugins.clear();
}

export function listValidationPlugins(): PluginSummary[] {
  return Array.from(validationPlugins.values()).map((p) => ({
    id: p.id,
    name: p.name,
    version: p.version,
    description: p.description,
    profiles: p.profiles ? [...p.profiles] : ["*"],
  }));
}

export function runValidationPlugins(packet: PermitPacket, profileId: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const plugin of validationPlugins.values()) {
    if (plugin.profiles && plugin.profiles.length > 0 && !plugin.profiles.includes(profileId)) {
      continue;
    }
    const produced = plugin.evaluate(packet);
    if (Array.isArray(produced)) {
      issues.push(...produced);
    }
  }
  return issues;
}
