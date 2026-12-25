/**
 * Configurable Permit Workflow Engine with state transition guards
 * and role-based permission checks.
 */

import {
  newId,
  PacketStatus,
  type PermitPacket,
  touchManifest,
  type UserRole,
  utcNowIso,
  type WorkflowEvent,
} from "./models";
import { createAuditEvent } from "./security";

export const ALLOWED_TRANSITIONS: Record<PacketStatus, PacketStatus[]> = {
  [PacketStatus.DRAFT]: [PacketStatus.SUBMITTED, PacketStatus.WITHDRAWN, PacketStatus.ARCHIVED],
  [PacketStatus.SUBMITTED]: [
    PacketStatus.UNDER_REVIEW,
    PacketStatus.ADDITIONAL_INFO_REQUIRED,
    PacketStatus.WITHDRAWN,
  ],
  [PacketStatus.UNDER_REVIEW]: [
    PacketStatus.ADDITIONAL_INFO_REQUIRED,
    PacketStatus.APPROVED,
    PacketStatus.DENIED,
    PacketStatus.WITHDRAWN,
  ],
  [PacketStatus.ADDITIONAL_INFO_REQUIRED]: [
    PacketStatus.RESUBMITTED,
    PacketStatus.WITHDRAWN,
  ],
  [PacketStatus.RESUBMITTED]: [
    PacketStatus.UNDER_REVIEW,
    PacketStatus.ADDITIONAL_INFO_REQUIRED,
    PacketStatus.WITHDRAWN,
  ],
  [PacketStatus.APPROVED]: [PacketStatus.ARCHIVED],
  [PacketStatus.DENIED]: [PacketStatus.ARCHIVED],
  [PacketStatus.WITHDRAWN]: [PacketStatus.ARCHIVED],
  [PacketStatus.ARCHIVED]: [],
};

const ROLE_TRANSITION_PERMISSIONS: Record<UserRole, PacketStatus[]> = {
  applicant: [PacketStatus.SUBMITTED, PacketStatus.RESUBMITTED, PacketStatus.WITHDRAWN],
  reviewer: [
    PacketStatus.UNDER_REVIEW,
    PacketStatus.ADDITIONAL_INFO_REQUIRED,
    PacketStatus.APPROVED,
    PacketStatus.DENIED,
  ],
  admin: Object.values(PacketStatus),
  auditor: [],
};

export interface TransitionCheck {
  allowed: boolean;
  reason?: string;
}

export function getAllowedNextStatuses(
  current: PacketStatus,
  role: UserRole
): PacketStatus[] {
  const structural = ALLOWED_TRANSITIONS[current] ?? [];
  const permitted = new Set(ROLE_TRANSITION_PERMISSIONS[role] ?? []);
  return structural.filter((st) => permitted.has(st));
}

export function checkTransition(
  current: PacketStatus,
  target: PacketStatus,
  role: UserRole
): TransitionCheck {
  if (current === target) {
    return { allowed: false, reason: `Packet is already in status "${current}".` };
  }
  const structural = ALLOWED_TRANSITIONS[current] ?? [];
  if (!structural.includes(target)) {
    return {
      allowed: false,
      reason: `Transition "${current}" → "${target}" is not permitted by workflow rules.`,
    };
  }
  const permitted = ROLE_TRANSITION_PERMISSIONS[role] ?? [];
  if (!permitted.includes(target)) {
    return {
      allowed: false,
      reason: `Role "${role}" does not have permission to transition a packet to "${target}".`,
    };
  }
  return { allowed: true };
}

export function applyWorkflowTransition(
  packet: PermitPacket,
  target: PacketStatus,
  actor: string,
  role: UserRole,
  reason = ""
): { ok: boolean; error?: string; event?: WorkflowEvent } {
  const current = packet.manifest.status;
  const check = checkTransition(current, target, role);
  if (!check.allowed) {
    packet.audit_log = packet.audit_log ?? [];
    packet.audit_log.push(
      createAuditEvent({
        action: "workflow.transition",
        actor,
        actor_role: role,
        resource_id: packet.manifest.packet_id,
        outcome: "denied",
        summary: `Denied transition ${current} -> ${target}: ${check.reason}`,
      })
    );
    return { ok: false, error: check.reason };
  }

  const event: WorkflowEvent = {
    id: newId("WFE"),
    from_status: current,
    to_status: target,
    actor: actor.trim() || "Unknown Actor",
    actor_role: role,
    reason: reason.trim() || `Transitioned from ${current} to ${target}`,
    timestamp: utcNowIso(),
  };

  packet.manifest.status = target;
  packet.workflow_history = packet.workflow_history ?? [];
  packet.workflow_history.push(event);
  packet.audit_log = packet.audit_log ?? [];
  packet.audit_log.push(
    createAuditEvent({
      action: "workflow.transition",
      actor: event.actor,
      actor_role: role,
      resource_id: packet.manifest.packet_id,
      outcome: "success",
      summary: `Transitioned ${current} -> ${target}`,
    })
  );
  touchManifest(packet);
  return { ok: true, event };
}
