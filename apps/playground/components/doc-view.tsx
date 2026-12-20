"use client";

import { AgentspaceProvider, DocEditor, PresenceList } from "@agentspace/react";
import { DocTitle } from "@/components/doc-title";
import { StatusBadge } from "@/components/status-badge";
import { resolveServerUrl } from "@/lib/config";
import { exposeTestHook } from "@/lib/test-hook";
import { tokenGetter } from "@/lib/tokens";
import { uploadImage } from "@/lib/upload-image";
import { findUser } from "@/lib/users";

type DocViewProps = { docId: string; userId: string; sync?: string };

export default function DocView({ docId, userId, sync }: DocViewProps) {
  const { id, name, color, role } = findUser(userId);

  return (
    <AgentspaceProvider
      serverUrl={resolveServerUrl(sync ?? null)}
      getToken={tokenGetter(id)}
      uploadImage={uploadImage}
    >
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
