import { useDocument } from "@agentspace/react";
import { cn } from "@/lib/cn";

const LABELS = {
  connecting: "Connecting",
  connected: "Connected",
  disconnected: "Offline",
  rejected: "Rejected",
} as const;

const STATE_CLASS = {
  connecting: "status-connecting",
  connected: "status-connected",
  disconnected: "status-disconnected",
  rejected: "status-rejected",
} as const;

export function StatusBadge() {
  const { status } = useDocument();
  return (
    <p
      className={cn("status", STATE_CLASS[status.state])}
      role="status"
      data-testid="status"
      data-state={status.state}
    >
      {LABELS[status.state]}
      {status.code ? ` (${status.code})` : null}
    </p>
  );
}
