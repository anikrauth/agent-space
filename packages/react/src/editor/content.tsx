import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { useContext } from "react";
import { CursorsContext } from "./cursors-context";

export function Content() {
  const cursorsRef = useContext(CursorsContext);
  return (
    <>
      <ContentEditable className="as-content" aria-label="Document" />
      <div ref={cursorsRef} className="as-cursors" />
    </>
  );
}
