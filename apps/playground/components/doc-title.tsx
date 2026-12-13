import { useDocument } from "@agentspace/react";

export function DocTitle() {
  const { title } = useDocument();
  return <h2 className="doc-title">{title || "Untitled"}</h2>;
}
