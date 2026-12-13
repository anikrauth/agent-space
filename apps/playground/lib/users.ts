// DEV ONLY: the token is the user id; there is no real authentication. Do not copy into production.

export type PlaygroundUser = {
  id: string;
  name: string;
  color: string;
  role: "viewer" | "editor";
};

export const USERS: PlaygroundUser[] = [
  { id: "ana", name: "Ana", color: "#2563eb", role: "editor" },
  { id: "ben", name: "Ben", color: "#db2777", role: "editor" },
  { id: "viv", name: "Viv", color: "#16a34a", role: "viewer" },
];

export const DEFAULT_USER = USERS[0] as PlaygroundUser;

const GUEST_COLOR = "#6b7280";

export const findUser = (id: string | undefined): PlaygroundUser => {
  if (!id) return DEFAULT_USER;
  return USERS.find((u) => u.id === id) ?? { id, name: id, color: GUEST_COLOR, role: "viewer" };
};
