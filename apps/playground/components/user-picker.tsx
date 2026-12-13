import Link from "next/link";
import { cn } from "@/lib/cn";
import { USERS } from "@/lib/users";

type UserPickerProps = { docId: string; activeId: string };

export function UserPicker({ docId, activeId }: UserPickerProps) {
  return (
    <nav aria-label="Switch user">
      <ul className="user-picker">
        {USERS.map((user) => (
          <li key={user.id}>
            <Link
              href={`/doc/${docId}?user=${user.id}`}
              className={cn("user-link", user.id === activeId && "user-link-active")}
              aria-current={user.id === activeId ? "true" : undefined}
              style={{ borderColor: user.color }}
            >
              {user.name} ({user.role})
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
