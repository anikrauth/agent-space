import { usePresence } from "./use-presence";

export function PresenceList() {
  const users = usePresence();
  return (
    <ul className="as-presence" aria-label="Collaborators">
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
