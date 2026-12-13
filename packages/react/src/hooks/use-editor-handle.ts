import type { EditorHandle } from "../editor/handle";
import { useEditorStore } from "../store/context";

export const useEditorHandle = (): EditorHandle | null => useEditorStore((s) => s.handle);
