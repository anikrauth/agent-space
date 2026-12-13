import { createHeadlessEditor } from "@lexical/headless";
import type { LexicalEditor } from "lexical";
import { DOC_NODES } from "./nodes";

export function createDocEditor(): LexicalEditor {
  return createHeadlessEditor({
    namespace: "agentspace",
    nodes: [...DOC_NODES],
    onError: (e) => {
      throw e;
    },
  });
}
