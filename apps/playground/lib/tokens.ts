import { USERS } from "@/lib/users";

export const tokenGetters = Object.fromEntries(
  USERS.map((user) => [user.id, () => Promise.resolve(user.id)]),
) as Record<string, () => Promise<string>>;
