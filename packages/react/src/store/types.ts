import type * as Y from "yjs";
import type { EditorHandle } from "../editor/handle";
import type { ConnectionStatus } from "../provider/status";

export type BlockKind =
  | "paragraph"
  | "h1"
  | "h2"
  | "h3"
  | "quote"
  | "code"
  | "bullet"
  | "number"
  | "check";

export type TextFormatKey =
  | "bold"
  | "italic"
  | "underline"
  | "strikethrough"
  | "code"
  | "highlight";

export type ToolbarState = {
  block: BlockKind;
  formats: TextFormatKey[];
  isLink: boolean;
  canUndo: boolean;
  canRedo: boolean;
};

export type PresenceUser = {
  clientId: number;
  name: string;
  color: string;
  isLocal: boolean;
};

export type LinkKind = "link" | "image";

export type LinkPopoverState = { open: boolean; url: string; kind: LinkKind };

export type EditorStore = {
  readOnly: boolean;
  status: ConnectionStatus;
  presence: PresenceUser[];
  title: string;
  ydoc: Y.Doc | null;
  handle: EditorHandle | null;
  toolbar: ToolbarState;
  linkPopover: LinkPopoverState;
  blockMenuOpen: boolean;
  setReadOnly: (readOnly: boolean) => void;
  setStatus: (status: ConnectionStatus) => void;
  setPresence: (presence: PresenceUser[]) => void;
  setTitle: (title: string) => void;
  setYdoc: (ydoc: Y.Doc | null) => void;
  setHandle: (handle: EditorHandle | null) => void;
  setToolbar: (toolbar: ToolbarState) => void;
  setLinkPopover: (linkPopover: LinkPopoverState) => void;
  setBlockMenuOpen: (open: boolean) => void;
  closeBlockMenu: () => void;
  openLinkPopover: (url: string, kind?: LinkKind) => void;
  closeLinkPopover: () => void;
};
