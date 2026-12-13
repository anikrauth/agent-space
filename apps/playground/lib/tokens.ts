const getters = new Map<string, () => Promise<string>>();

export const tokenGetter = (userId: string) => {
  let getter = getters.get(userId);
  if (!getter) {
    getter = () => Promise.resolve(userId);
    getters.set(userId, getter);
  }
  return getter;
};
