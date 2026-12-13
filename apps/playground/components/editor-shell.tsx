"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { UserPicker } from "@/components/user-picker";
import { findUser } from "@/lib/users";

const DocView = dynamic(() => import("@/components/doc-view"), {
  ssr: false,
  loading: () => <p className="status">Loading editor</p>,
});

type EditorShellProps = { docId: string; userId?: string; sync?: string };

export function EditorShell({ docId, userId, sync }: EditorShellProps) {
  const user = findUser(userId);
  return (
    <main className="shell">
      <header className="shell-bar">
        <h1>
          <Link href="/">Agentspace playground</Link>
        </h1>
        <UserPicker docId={docId} activeId={user.id} />
      </header>
      <DocView key={`${docId}:${user.id}`} docId={docId} userId={user.id} sync={sync} />
    </main>
  );
}
