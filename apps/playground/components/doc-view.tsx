"use client";

import { AgentspaceProvider, DocEditor, PresenceList } from "@agentspace/react";
import { DocTitle } from "@/components/doc-title";
import { StatusBadge } from "@/components/status-badge";
import { SERVER_URL } from "@/lib/config";
import { exposeTestHook } from "@/lib/test-hook";
import { tokenGetters } from "@/lib/tokens";
import { findUser } from "@/lib/users";

type DocViewProps = { docId: string; userId: string };

export default function DocView({ docId, userId }: DocViewProps) {
  const { id, name, color, role } = findUser(userId);
  const getToken = tokenGetters[id] as () => Promise<string>;

  return (
    <AgentspaceProvider serverUrl={SERVER_URL} getToken={getToken}>
      <DocEditor.Root
        docId={docId}
        user={{ id, name, color }}
        readOnly={role === "viewer"}
        onReady={exposeTestHook}
      >
        <header className="doc-bar">
          <DocTitle />
          <PresenceList />
          <StatusBadge />
        </header>
        {role === "editor" && <DocEditor.Toolbar />}
        <DocEditor.Content />
      </DocEditor.Root>
    </AgentspaceProvider>
  );
}
