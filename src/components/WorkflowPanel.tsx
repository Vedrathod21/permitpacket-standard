import React, { useState } from "react";
import { ArrowRight, CheckCircle2, Plus } from "lucide-react";
import {
  getAllowedNextStatuses,
  type PacketStatus,
  type PermitPacket,
  type UserRole,
} from "../permitpacket";

interface WorkflowPanelProps {
  packet: PermitPacket;
  busy: boolean;
  onTransition: (target: PacketStatus, actor: string, role: UserRole, reason: string) => Promise<void>;
  onAddTask: (title: string, assignee: string, dueDate: string) => Promise<void>;
  onToggleTask: (taskId: string) => void;
  onAddComment: (author: string, role: UserRole, body: string) => Promise<void>;
}

const ROLES: UserRole[] = ["applicant", "reviewer", "admin", "auditor"];

function fmt(val: string): string {
  return val.replace(/_/g, " ");
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export default function WorkflowPanel({
  packet,
  busy,
  onTransition,
  onAddTask,
  onToggleTask,
  onAddComment,
}: WorkflowPanelProps) {
  const [role, setRole] = useState<UserRole>("reviewer");
  const [actor, setActor] = useState("M. Patel, Senior Planner");
  const [reason, setReason] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskAssignee, setTaskAssignee] = useState(packet.manifest.assigned_reviewer ?? "M. Patel, Senior Planner");
  const [taskDue, setTaskDue] = useState("");
  const [commentBody, setCommentBody] = useState("");

  const allowedNext = getAllowedNextStatuses(packet.manifest.status, role);
  const history = packet.workflow_history ?? [];
  const tasks = packet.tasks ?? [];
  const comments = packet.comments ?? [];
  const audit = packet.audit_log ?? [];

  return (
    <div className="space-y-8">
      {/* Transition Controls */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#F4F3EF]">Workflow State Transitions</h2>
            <p className="mt-1 text-xs text-[#AAB7C8]">
              Current status:{" "}
              <span className="font-mono-code text-[#C8A96B] capitalize">
                {fmt(packet.manifest.status)}
              </span>
              <span className="mx-2" aria-hidden="true">·</span>
              Transitions are checked against state-machine rules and the selected role.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="block">
            <span className="text-xs text-[#AAB7C8]">Actor Name</span>
            <input
              type="text"
              value={actor}
              onChange={(e) => setActor(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#AAB7C8]">Acting Role (RBAC Preview)</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="mt-1 w-full px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-[#AAB7C8]">Transition Note / Reason</span>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Optional justification"
              className="mt-1 w-full px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352] focus:border-[#C8A96B]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {allowedNext.length === 0 ? (
            <p className="text-xs text-[#8A9BB5]">
              No transitions permitted from "{fmt(packet.manifest.status)}" for role "{role}".
            </p>
          ) : (
            allowedNext.map((target) => (
              <button
                key={target}
                type="button"
                disabled={busy}
                onClick={async () => {
                  await onTransition(target, actor, role, reason);
                  setReason("");
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded border border-[#315D91] bg-[#315D91]/20 hover:bg-[#315D91]/40 text-[#F4F3EF] capitalize whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                Move to {fmt(target)}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Tasks */}
      <div className="pt-6 border-t border-[#18243E] space-y-4">
        <h2 className="text-sm font-semibold text-[#F4F3EF]">
          Review Tasks ({tasks.length})
        </h2>

        {tasks.length === 0 ? (
          <p className="text-xs text-[#8A9BB5]">No review tasks assigned yet.</p>
        ) : (
          <div className="divide-y divide-[#152038]">
            {tasks.map((task) => (
              <div key={task.id} className="py-3 flex items-start justify-between gap-4">
                <div className="space-y-0.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-[#AAB7C8]">
                    <span className="font-mono-code text-[#C8A96B]">{task.id}</span>
                    <span aria-hidden="true">·</span>
                    <span className={task.status === "completed" ? "text-emerald-400" : "text-[#8AB4E8]"}>
                      {fmt(task.status)}
                    </span>
                    {task.due_date && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-code">Due {task.due_date}</span>
                      </>
                    )}
                  </div>
                  <p className={`text-sm ${task.status === "completed" ? "line-through text-[#8A9BB5]" : "text-[#F4F3EF]"}`}>
                    {task.title}
                  </p>
                  <p className="text-[#AAB7C8]">Assignee: {task.assignee}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded border border-[#2A3B5E] hover:border-[#C8A96B]/60 text-[#D9E0E8] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {task.status === "completed" ? "Reopen" : "Complete"}
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <input
            type="text"
            placeholder="Task title"
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
          />
          <input
            type="text"
            placeholder="Assignee"
            value={taskAssignee}
            onChange={(e) => setTaskAssignee(e.target.value)}
            className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
          />
          <input
            type="date"
            value={taskDue}
            onChange={(e) => setTaskDue(e.target.value)}
            className="px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352] font-mono-code"
          />
          <button
            type="button"
            disabled={busy || !taskTitle.trim() || !taskAssignee.trim()}
            onClick={async () => {
              await onAddTask(taskTitle.trim(), taskAssignee.trim(), taskDue);
              setTaskTitle("");
              setTaskDue("");
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded bg-[#315D91] hover:bg-[#3A6BA6] text-white whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Task
          </button>
        </div>
      </div>

      {/* Comments */}
      <div className="pt-6 border-t border-[#18243E] space-y-4">
        <h2 className="text-sm font-semibold text-[#F4F3EF]">
          Review Comments ({comments.length})
        </h2>
        <div className="divide-y divide-[#152038]">
          {comments.map((c) => (
            <div key={c.id} className="py-3 text-xs space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[#AAB7C8]">
                <span className="font-medium text-[#F4F3EF]">{c.author}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{c.author_role}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-code">{fmtDate(c.created_at)}</span>
              </div>
              <p className="text-sm text-[#D9E0E8]">{c.body}</p>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Add review comment..."
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            className="flex-1 px-3 py-2 text-xs rounded bg-[#030509] border border-[#243352]"
          />
          <button
            type="button"
            disabled={busy || !commentBody.trim()}
            onClick={async () => {
              await onAddComment(actor, role, commentBody.trim());
              setCommentBody("");
            }}
            className="px-4 py-2 text-xs font-medium rounded border border-[#2A3B5E] bg-[#0D172B] hover:border-[#C8A96B]/60 text-[#F4F3EF] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
          >
            Post Comment
          </button>
        </div>
      </div>

      {/* History & Audit Trail */}
      <div className="pt-6 border-t border-[#18243E] grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[#F4F3EF]">Workflow History</h3>
          <div className="divide-y divide-[#152038] text-xs">
            {[...history].reverse().map((ev) => (
              <div key={ev.id} className="py-2.5 space-y-0.5">
                <div className="font-mono-code text-[#C8A96B] capitalize">
                  {ev.from_status ? `${fmt(ev.from_status)} → ` : ""}
                  {fmt(ev.to_status)}
                </div>
                <p className="text-[#D9E0E8]">{ev.reason}</p>
                <p className="text-[#8A9BB5] font-mono-code">
                  {ev.actor} ({ev.actor_role}) · {fmtDate(ev.timestamp)}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[#F4F3EF]">Audit Log</h3>
          <div className="divide-y divide-[#152038] text-xs">
            {[...audit].reverse().slice(0, 12).map((ev) => (
              <div key={ev.id} className="py-2.5 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2 font-mono-code">
                  <span className="text-[#F4F3EF]">{ev.action}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      ev.outcome === "success"
                        ? "text-emerald-400"
                        : ev.outcome === "denied"
                          ? "text-[#C8A96B]"
                          : "text-rose-400"
                    }
                  >
                    {ev.outcome}
                  </span>
                </div>
                <p className="text-[#D9E0E8]">{ev.summary}</p>
                <p className="text-[#8A9BB5] font-mono-code">
                  {ev.actor} ({ev.actor_role}) · {fmtDate(ev.timestamp)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
