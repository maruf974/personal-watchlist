export type AppUser = { name: string; password: string };

export function appUsers(): AppUser[] {
  return (process.env.APP_USERS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((pair) => {
      const i = pair.indexOf(":");
      return { name: pair.slice(0, i).trim(), password: pair.slice(i + 1) };
    })
    .filter((u) => u.name && u.password);
}

/** Telegram numeric ID -> display name */
export function telegramUsers(): Map<string, string> {
  const map = new Map<string, string>();
  for (const pair of (process.env.TELEGRAM_USERS ?? "").split(",")) {
    const i = pair.indexOf(":");
    if (i > 0) map.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
  }
  return map;
}

const COLORS = ["#0E5A6B", "#A86A12"];
export function userColor(name: string): string {
  const i = appUsers().findIndex((u) => u.name.toLowerCase() === name.toLowerCase());
  return COLORS[(i < 0 ? 0 : i) % COLORS.length];
}
