import { cn } from "../lib/cn";
import { usePresence } from "./use-presence";

export type PresenceListProps = { className?: string };

export function PresenceList({ className }: PresenceListProps) {
  const users = usePresence();
  return (
    <ul className={cn("as-presence", className)} aria-label="Collaborators">
      {users.map(({ clientId, name, color }) => (
        <li
          key={clientId}
          className="as-presence-user"
          title={name}
          style={{ backgroundColor: color }}
        >
          {[...name][0]?.toUpperCase()}
        </li>
      ))}
    </ul>
  );
}
