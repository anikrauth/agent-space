import { useEffect, useRef, useState } from "react";
import { useAgentspaceConfig } from "../provider/config";
import { useEditorStore } from "../store/context";

type Request = { getToken: () => Promise<string>; promise: Promise<string> };

export function useToken(): string | null {
  const { getToken } = useAgentspaceConfig();
  const setStatus = useEditorStore((s) => s.setStatus);
  const request = useRef<Request | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    if (request.current?.getToken !== getToken) request.current = { getToken, promise: getToken() };
    request.current.promise.then(
      (value) => live && setToken(value),
      () => live && setStatus({ state: "rejected", code: 4401 }),
    );
    return () => {
      live = false;
    };
  }, [getToken, setStatus]);

  return token;
}
