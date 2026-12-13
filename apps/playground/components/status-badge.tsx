import { useDocument } from "@agentspace/react";
import { cn } from "@/lib/cn";

const LABELS = {
  connecting: "Connecting",
  connected: "Connected",
  disconnected: "Offline",
  rejected: "Rejected",
} as const;

export function StatusBadge() {
  const { status } = useDocument();
  return (
    <p
      className={cn("status", `status-${status.state}`)}
      role="status"
      data-testid="status"
      data-state={status.state}
    >
      {LABELS[status.state]}
      {status.code ? ` (${status.code})` : null}
    </p>
  );
}
