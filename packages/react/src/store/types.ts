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
  status: ConnectionStatus;
  presence: PresenceUser[];
  title: string;
  toolbar: ToolbarState;
  linkPopover: LinkPopoverState;
  blockMenuOpen: boolean;
  setStatus: (status: ConnectionStatus) => void;
  setPresence: (presence: PresenceUser[]) => void;
  setTitle: (title: string) => void;
  setToolbar: (toolbar: ToolbarState) => void;
  setLinkPopover: (linkPopover: LinkPopoverState) => void;
  setBlockMenuOpen: (open: boolean) => void;
  openLinkPopover: (url: string, kind?: LinkKind) => void;
  closeLinkPopover: () => void;
};
