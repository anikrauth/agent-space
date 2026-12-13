import { Content } from "./content";
import { Root, type DocEditorRootProps } from "./root";

export type DocEditorProps = Omit<DocEditorRootProps, "children"> & {
  toolbar?: "default" | "none";
};

function DocEditorComponent({ toolbar: _toolbar, ...props }: DocEditorProps) {
  return (
    <Root {...props}>
      <Content />
    </Root>
  );
}

export const DocEditor = Object.assign(DocEditorComponent, { Root, Content });
