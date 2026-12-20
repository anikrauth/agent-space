import { useEffect, useRef, useState } from "react";
import { useAgentspaceConfig } from "../provider/config";
import { useEditorStore } from "../store/context";

export function useToken(): string | null {
  const { getToken } = useAgentspaceConfig();
  const setStatus = useEditorStore((s) => s.setStatus);
  const request = useRef<Promise<string> | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    request.current ??= getToken();
    request.current.then(
      (value) => live && setToken(value),
      () => live && setStatus({ state: "rejected", code: 4401 }),
    );
    return () => {
      live = false;
    };
  }, [getToken, setStatus]);

  return token;
}
