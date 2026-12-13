import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { useContext } from "react";
import { cn } from "../lib/cn";
import { CursorsContext } from "./cursors-context";

export type ContentProps = { className?: string };

export function Content({ className }: ContentProps) {
  const cursorsRef = useContext(CursorsContext);
  return (
    <>
      <ContentEditable className={cn("as-content", className)} aria-label="Document" />
      <div ref={cursorsRef} className="as-cursors" />
    </>
  );
}
