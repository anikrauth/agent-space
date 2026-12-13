import { CheckListPlugin } from "@lexical/react/LexicalCheckListPlugin";
import { ClickableLinkPlugin } from "@lexical/react/LexicalClickableLinkPlugin";
import { CollaborationPlugin } from "@lexical/react/LexicalCollaborationPlugin";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { LinkPlugin } from "@lexical/react/LexicalLinkPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { MarkdownShortcutPlugin } from "@lexical/react/LexicalMarkdownShortcutPlugin";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { TabIndentationPlugin } from "@lexical/react/LexicalTabIndentationPlugin";
import { TablePlugin } from "@lexical/react/LexicalTablePlugin";
import { TRANSFORMERS } from "@lexical/markdown";
import { useContext } from "react";
import { BlockIdsPlugin } from "./block-ids-plugin";
import { CursorsContext } from "./cursors-context";
import { EditorStatePlugin } from "./editor-state-plugin";
import type { EditorHandle } from "./handle";
import { useProviderFactory } from "./use-provider-factory";
import { useToken } from "./use-token";

export type EditorUser = { id: string; name: string; color: string };

type EditorPluginsProps = {
  docId: string;
  user: EditorUser;
  readOnly: boolean;
  onReady?: (handle: EditorHandle) => void;
};

const SAFE_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

export function validateUrl(url: string): boolean {
  try {
    return SAFE_PROTOCOLS.has(new URL(url).protocol);
  } catch {
    return false;
  }
}

export function EditorPlugins({ docId, user, readOnly, onReady }: EditorPluginsProps) {
  const cursorsRef = useContext(CursorsContext);
  const providerFactory = useProviderFactory(useToken());

  return (
    <>
      <RichTextPlugin contentEditable={<></>} ErrorBoundary={LexicalErrorBoundary} />
      <ListPlugin />
      <CheckListPlugin />
      <LinkPlugin validateUrl={validateUrl} />
      <ClickableLinkPlugin />
      <TablePlugin />
      <TabIndentationPlugin />
      <MarkdownShortcutPlugin transformers={TRANSFORMERS} />
      {providerFactory && (
        <CollaborationPlugin
          id={docId}
          providerFactory={providerFactory}
          shouldBootstrap={false}
          username={user.name}
          cursorColor={user.color}
          cursorsContainerRef={cursorsRef ?? undefined}
        />
      )}
      <BlockIdsPlugin />
      <EditorStatePlugin readOnly={readOnly} onReady={onReady} />
    </>
  );
}
