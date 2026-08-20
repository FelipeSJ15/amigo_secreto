const STORAGE_KEY = "amigo-secreto-my-groups";

export type MyGroup = {
  id: string;
  name: string;
  createdAt: string;
};

export function getMyGroups(): MyGroup[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addMyGroup(group: MyGroup) {
  if (typeof window === "undefined") return;
  const groups = getMyGroups().filter((g) => g.id !== group.id);
  groups.unshift(group);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(groups));
}
