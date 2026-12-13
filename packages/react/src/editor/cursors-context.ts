import { createContext, type RefObject } from "react";

export const CursorsContext = createContext<RefObject<HTMLDivElement> | null>(null);
