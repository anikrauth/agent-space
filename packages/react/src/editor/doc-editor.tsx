import { PresenceList } from "../presence/presence-list";
import { Toolbar } from "../toolbar/toolbar";
import { Content } from "./content";
import { Root, type DocEditorRootProps } from "./root";

export type DocEditorProps = Omit<DocEditorRootProps, "children"> & {
  toolbar?: "default" | "none";
};

function DocEditorComponent({ toolbar = "default", ...props }: DocEditorProps) {
  return (
    <Root {...props}>
      {toolbar === "default" && <Toolbar />}
      <PresenceList className="as-presence-row" />
      <Content />
    </Root>
  );
}

export const DocEditor = Object.assign(DocEditorComponent, { Root, Content, Toolbar });
