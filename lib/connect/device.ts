/**
 * Was das Handy sich merkt: das eigene Bindungstoken je Tab (sessionStorage),
 * eine kurze Liste gemerkter Bindungen (localStorage) für die Rückkehr in die
 * Lobby und der einmal gewählte Gastname. Kein Login, jederzeit löschbar –
 * „Trennen“ entfernt das Token.
 */

const TAB_KEY = "hausboard_connect_tab";
const LIST_KEY = "hausboard_connect_tokens";
const NAME_KEY = "hausboard_guest_name";
const DEVICE_KEY = "hausboard_device_id";
const MAX_TOKENS = 6;

function tabStore(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function localStore(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readTabToken(): string | null {
  try {
    return tabStore()?.getItem(TAB_KEY) || null;
  } catch {
    return null;
  }
}

function readList(): string[] {
  try {
    const raw = localStore()?.getItem(LIST_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === "string") : [];
  } catch {
    return [];
  }
}

function writeList(tokens: string[]): void {
  try {
    localStore()?.setItem(LIST_KEY, JSON.stringify(tokens.slice(0, MAX_TOKENS)));
  } catch {
    // Speicher voll oder gesperrt: dann bleibt nur das Tab-Token.
  }
}

/** Alle gemerkten Bindungen, die dieses Handy zuletzt benutzt hat (neueste zuerst). */
export function listTokens(): string[] {
  const out: string[] = [];
  const tab = readTabToken();
  if (tab) out.push(tab);
  for (const token of readList()) {
    if (!out.includes(token)) out.push(token);
  }
  return out;
}

/** Neues Bindungstoken merken – im Tab und in der Liste für später. */
export function rememberBinding(token: string): void {
  if (!token) return;
  try {
    tabStore()?.setItem(TAB_KEY, token);
  } catch {
    // Tab-Speicher gesperrt: Liste trägt trotzdem.
  }
  const rest = readList().filter((entry) => entry !== token);
  writeList([token, ...rest]);
}

/** „Trennen“ oder beendete Lobby: nur dieses Token vergessen, andere Handys bleiben. */
export function forgetToken(token: string | null | undefined): void {
  if (!token) return;
  try {
    if (tabStore()?.getItem(TAB_KEY) === token) tabStore()?.removeItem(TAB_KEY);
  } catch {
    // egal
  }
  writeList(readList().filter((entry) => entry !== token));
}

export function readGuestName(): string {
  try {
    return (localStore()?.getItem(NAME_KEY) ?? "").trim();
  } catch {
    return "";
  }
}

export function writeGuestName(name: string): void {
  try {
    localStore()?.setItem(NAME_KEY, name);
  } catch {
    // ohne Speicher wird der Name nur für diese Verbindung gesendet
  }
}

/** Kennung dieses Tabs – zwei Handys im selben Browserprofil bleiben getrennt. */
export function getDeviceId(): string {
  try {
    const store = tabStore();
    if (!store) return "";
    let id = store.getItem(DEVICE_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
      store.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}
