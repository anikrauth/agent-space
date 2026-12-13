export { DocEditor, type DocEditorProps } from "./editor/doc-editor";
export type { EditorHandle } from "./editor/handle";
export { AgentspaceProvider, type AgentspaceProviderProps } from "./provider/agentspace-provider";
export { useAgentspaceConfig, type AgentspaceConfig } from "./provider/config";
export { createProviderFactory, type ProviderFactoryOptions } from "./provider/provider-factory";
export { statusFromClose, type ConnectionStatus } from "./provider/status";
export { usePresence } from "./presence/use-presence";
export { createEditorStore } from "./store/editor-store";
export { EditorStoreContext, useEditorStore } from "./store/context";
export type {
  BlockKind,
  EditorStore,
  LinkKind,
  LinkPopoverState,
  PresenceUser,
  TextFormatKey,
  ToolbarState,
} from "./store/types";
