import { APP_VERSION, PROFILE_VERSION, defaultProfile } from "./defaultProfile";
import { isProfile } from "./profileSchema";
import type { FolioProfile, OnboardingDraft, ProfileActivity, ProfileDocument, ThemeMode } from "./types";

const PROFILE_KEY = "folio.profile";
const THEME_KEY = "folio.theme";
const ONBOARDING_DRAFT_KEY = "folio.onboarding-draft";

type ChromeLikeStorage = {
  storage?: {
    local?: {
      get(keys?: string | string[] | Record<string, unknown> | null): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
      remove(keys: string | string[]): Promise<void>;
    };
  };
};

function getLocalStorageArea() {
  const browserApi = typeof chrome === "undefined" ? undefined : (chrome as ChromeLikeStorage);
  return browserApi?.storage?.local;
}

const INDEX_KEY = "folio.profileIndex";

export type Identity = { name: string; color: string; avatar: string };
export type ProfileEntry = Identity & { id: string; revision: number };
export type ProfileIndex = { entries: ProfileEntry[]; activeId: string; enabled: boolean; samplesAdded?: boolean };
export const initialIdentity: Identity = { name: "Default Profile", color: "Violet", avatar: "Initials" };

// Keep the original payload in place, even when there's no room for a second copy.
function profileKey(id: string) {
  return id === "legacy" ? PROFILE_KEY : PROFILE_KEY + "." + id;
}

async function read(key: string) {
  const storage = getLocalStorageArea();
  if (storage) return (await storage.get(key))[key];
  const raw = localStorage.getItem(key);
  return raw === null ? undefined : JSON.parse(raw) as unknown;
}

async function write(values: Record<string, unknown>) {
  const storage = getLocalStorageArea();
  if (storage) return storage.set(values);
  const previous = new Map<string, string | null>();
  try {
    for (const [key, value] of Object.entries(values)) {
      previous.set(key, localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch (error) {
    for (const [key, old] of previous) {
      if (old === null) localStorage.removeItem(key);
      else localStorage.setItem(key, old);
    }
    throw error;
  }
}

async function readIndex(): Promise<ProfileIndex> {
  const index = await read(INDEX_KEY) as ProfileIndex | undefined;
  if (index !== undefined) {
    if (!index?.entries?.some(entry => entry.id === index.activeId)) throw new Error("Invalid profile index");
    return index.samplesAdded === true ? removeSamples(index) : index;
  }
  const legacy = await read(PROFILE_KEY);
  if (legacy === undefined) return { entries: [], activeId: "", enabled: true };
  if (!isProfile(legacy)) throw new Error("Cannot open existing profile");
  return {
    entries: [{ ...initialIdentity, id: "legacy", revision: 0 }],
    activeId: "legacy",
    enabled: legacy.preferences?.enabled ?? true
  };
}

async function readProfile(index: ProfileIndex, id: string) {
  if (!index.entries.some(entry => entry.id === id)) throw new Error("Profile no longer exists");
  const value = await read(profileKey(id));
  if (!isProfile(value)) throw new Error("Cannot open profile");
  const profile = normalizeProfile(value);
  profile.preferences.enabled = index.enabled;
  return profile;
}

// Serialize read-modify-write operations across the popup and all settings tabs.
async function transaction<T>(action: (index: ProfileIndex) => Promise<T>) {
  return navigator.locks.request("folio.profiles", async () => action(await readIndex()));
}

function sortedObject(_key: string, value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}

// Only timestamps and autofill counters varied between installs of the test build.
async function sampleFingerprint(entry: ProfileEntry, profile: FolioProfile) {
  const { metrics, ...data } = profile;
  const content = {
    name: entry.name.replace(/ \d+$/, ""), color: entry.color, avatar: entry.avatar,
    ...data,
    metadata: { ...data.metadata, createdAt: "", updatedAt: "" },
    preferences: { ...data.preferences, enabled: true },
    documents: data.documents.map(doc => ({
      ...doc, createdAt: "", updatedAt: "", lastUsedAt: "", usageCount: 0
    })),
    originalActivity: metrics.activityLog.filter(item => item.id === data.preferences.defaultResumeId)
      .map(item => ({ ...item, createdAt: "" }))
  };
  const bytes = new TextEncoder().encode(JSON.stringify(content, sortedObject));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

// Computed from scripts/sample-build.fixture.json. No example personal data ships.
const sampleFingerprints = new Set([
  "f905f511a7e03302a20a7fe192f234a8b39e3b92a7f8105b5fc5b876a1c5a711",
  "755566edf288c63b5306ea26ca61d3a0d80846b9d006319dd96a51c1f7c0100c",
  "db14d1ce086727c052fb8d41f441be8f38cc02d457635961c94ad7063d2b5e0f"
]);

async function removeSamples(index: ProfileIndex): Promise<ProfileIndex> {
  const matches = new Set<string>();
  for (const entry of index.entries) {
    if (entry.id === "legacy" || entry.revision !== 1 || !/ \(Sample\)(?: \d+)?$/.test(entry.name)) continue;
    const data = await read(profileKey(entry.id));
    if (!isProfile(data)) continue;
    const fingerprint = await sampleFingerprint(entry, data).catch(() => "");
    if (sampleFingerprints.has(fingerprint)) matches.add(entry.id);
  }

  const entries = index.entries.filter(entry => !matches.has(entry.id));
  const next = { ...index, entries, activeId: matches.has(index.activeId) ? entries[0]?.id ?? "" : index.activeId };
  delete next.samplesAdded;
  // Commit the surviving index before removing any payload. Never rewrite a survivor.
  if (entries.length) await write({ [INDEX_KEY]: next });
  const keys = Array.from(matches, profileKey);
  if (!entries.length) keys.push(INDEX_KEY);
  if (keys.length) {
    const storage = getLocalStorageArea();
    if (storage) await storage.remove(keys);
    else for (const key of keys) localStorage.removeItem(key);
  }
  return next;
}

export function getSession() {
  return transaction(async index => ({
    index,
    profile: index.activeId ? await readProfile(index, index.activeId) : null
  }));
}

export function exportProfile(id: string) {
  return transaction(async index => JSON.stringify(await readProfile(index, id), null, 2));
}

export function setEnabled(enabled: boolean) {
  return transaction(async index => {
    if (!index.activeId) throw new Error("No profile");
    await write({ [INDEX_KEY]: { ...index, enabled } });
  });
}

export function saveProfile(entry: ProfileEntry | undefined, input: FolioProfile, replace = false) {
  return transaction(async index => {
    const profile = normalizeProfile(input);
    const target = index.entries.find(item => item.id === entry?.id);
    if (entry) {
      if (!target || target.revision !== entry.revision) throw new Error("Profile changed in another tab");
      if (!replace) {
        // Preserve fills recorded while the editor was open.
        const latest = await readProfile(index, entry.id);
        const log = [...input.metrics.activityLog, ...latest.metrics.activityLog];
        profile.metrics = {
          ...latest.metrics,
          activityLog: log.filter((item, i) => log.findIndex(other => item.id === other.id) === i)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50)
        };
        profile.documents = profile.documents.map(doc => {
          const prior = latest.documents.find(item => item.id === doc.id);
          return prior ? { ...doc, usageCount: prior.usageCount, lastUsedAt: prior.lastUsedAt } : doc;
        });
      }
      target.revision++;
    } else {
      if (index.entries.length) throw new Error("Setup already complete");
      index.activeId = crypto.randomUUID();
      index.enabled = profile.preferences.enabled;
      index.entries.push({ ...initialIdentity, id: index.activeId, revision: 1 });
    }
    profile.preferences.enabled = index.enabled;
    await write({ [profileKey(entry?.id ?? index.activeId)]: profile, [INDEX_KEY]: index });
    return { index, profile };
  });
}

export function updateActivity(id: string, update: (profile: FolioProfile) => FolioProfile) {
  return transaction(async index => {
    const profile = update(await readProfile(index, id));
    await write({ [profileKey(id)]: profile });
    return profile;
  });
}

export type ProfileAction =
  | { type: "switch" | "delete"; id: string }
  | { type: "edit" | "duplicate" | "create"; id: string; identity: Identity };

export function manageProfile(action: ProfileAction) {
  return transaction(async index => {
    const entry = index.entries.find(item => item.id === action.id);
    if (!entry && action.type !== "create") throw new Error("Profile no longer exists");
    const changes: Record<string, unknown> = {};
    if (action.type === "delete") {
      if (index.entries.length <= 1) throw new Error("Keep at least one profile");
      index.entries = index.entries.filter(item => item.id !== action.id);
      if (action.id === index.activeId) index.activeId = index.entries[0].id;
    } else if (action.type === "switch") {
      index.activeId = action.id;
    } else if ("identity" in action) {
      const identity = { ...action.identity, name: action.identity.name.trim() };
      if (!identity.name || index.entries.some(item =>
        (action.type !== "edit" || item.id !== action.id) && item.name.toLowerCase() === identity.name.toLowerCase()
      )) throw new Error("Choose a unique profile name");
      if (action.type === "edit") {
        Object.assign(entry!, identity);
      } else {
        const source = action.type === "duplicate" ? await readProfile(index, action.id) : defaultProfile;
        const id = crypto.randomUUID();
        index.entries.push({ ...identity, id, revision: 1 });
        index.activeId = id;
        changes[profileKey(id)] = normalizeProfile({
          ...source,
          metadata: { ...source.metadata, createdAt: new Date().toISOString() },
          metrics: defaultProfile.metrics,
          preferences: { ...source.preferences, enabled: index.enabled },
          documents: source.documents.filter(doc => doc.name || doc.fileName || doc.content)
            .map(doc => ({ ...doc, usageCount: 0, lastUsedAt: "" }))
        });
      }
    }
    const profile = changes[profileKey(index.activeId)] as FolioProfile | undefined ?? await readProfile(index, index.activeId);
    await write({ ...changes, [INDEX_KEY]: index });
    if (action.type === "delete") {
      const storage = getLocalStorageArea();
      if (storage) await storage.remove(profileKey(action.id));
      else localStorage.removeItem(profileKey(action.id));
    }
    return { index, profile };
  });
}

export async function getThemeMode(): Promise<ThemeMode> {
  const storage = getLocalStorageArea();
  if (!storage) {
    return readThemeMode(localStorage.getItem(THEME_KEY));
  }

  const result = await storage.get(THEME_KEY);
  return readThemeMode(result[THEME_KEY]);
}

export async function saveThemeMode(mode: ThemeMode): Promise<void> {
  const storage = getLocalStorageArea();
  if (!storage) {
    localStorage.setItem(THEME_KEY, mode);
    return;
  }

  await storage.set({ [THEME_KEY]: mode });
}

export async function getOnboardingDraft(): Promise<OnboardingDraft | null> {
  const storage = getLocalStorageArea();
  const value = storage
    ? (await storage.get(ONBOARDING_DRAFT_KEY))[ONBOARDING_DRAFT_KEY]
    : readJson(localStorage.getItem(ONBOARDING_DRAFT_KEY));

  if (!value || typeof value !== "object") {
    return null;
  }

  const draft = value as Partial<OnboardingDraft>;
  if (!isProfile(draft.profile) || typeof draft.step !== "number" || (draft.path !== "resume" && draft.path !== "manual")) {
    return null;
  }

  return {
    profile: normalizeProfile(draft.profile),
    step: Math.max(0, Math.min(6, Math.floor(draft.step))),
    path: draft.path,
    updatedAt: typeof draft.updatedAt === "string" ? draft.updatedAt : new Date().toISOString()
  };
}

export async function saveOnboardingDraft(draft: OnboardingDraft): Promise<void> {
  const normalizedDraft: OnboardingDraft = {
    ...draft,
    profile: normalizeProfile(draft.profile),
    updatedAt: new Date().toISOString()
  };
  const storage = getLocalStorageArea();
  if (storage) {
    await storage.set({ [ONBOARDING_DRAFT_KEY]: normalizedDraft });
    return;
  }

  localStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(normalizedDraft));
}

export function clearFolioData() {
  return navigator.locks.request("folio.profiles", async () => {
    const storage = getLocalStorageArea();
    const keys = storage ? Object.keys(await storage.get(null)) : Object.keys(localStorage);
    const owned = keys.filter(key => [INDEX_KEY, PROFILE_KEY, ONBOARDING_DRAFT_KEY, THEME_KEY].includes(key) ||
      key.startsWith(PROFILE_KEY + "."));
    if (storage) await storage.remove(owned);
    else for (const key of owned) localStorage.removeItem(key);
  });
}

export async function clearOnboardingDraft(): Promise<void> {
  const storage = getLocalStorageArea();
  if (storage) {
    await storage.remove(ONBOARDING_DRAFT_KEY);
    return;
  }

  localStorage.removeItem(ONBOARDING_DRAFT_KEY);
}

function readJson(value: string | null): unknown {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

function normalizeProfile(profile: FolioProfile): FolioProfile {
  const legacyMetrics = (profile.metrics ?? {}) as Partial<FolioProfile["metrics"]> & { totalAutofills?: number };
  const totalFormsFilled = legacyMetrics.totalFormsFilled ?? legacyMetrics.totalAutofills ?? defaultProfile.metrics.totalFormsFilled;
  const now = new Date().toISOString();
  const metadata = profile.metadata ?? defaultProfile.metadata;

  return {
    ...profile,
    metadata: {
      ...defaultProfile.metadata,
      ...metadata,
      appVersion: APP_VERSION,
      profileVersion: PROFILE_VERSION,
      createdAt: metadata.createdAt || now,
      updatedAt: now
    },
    metrics: {
      ...defaultProfile.metrics,
      ...(profile.metrics ?? {}),
      totalFormsFilled,
      activityLog: normalizeActivityLog(profile.metrics?.activityLog ?? [])
    },
    documents: (profile.documents ?? []).map(normalizeDocument),
    preferences: {
      ...defaultProfile.preferences,
      ...(profile.preferences ?? {})
    }
  };
}

function normalizeDocument(document: ProfileDocument): ProfileDocument {
  const createdAt = document.createdAt || new Date().toISOString();

  return {
    ...document,
    id: document.id || makeDocumentId(document.fileName || document.name || "document"),
    mimeType: document.mimeType || "text/plain",
    size: document.size ?? document.content?.length ?? 0,
    content: document.content ?? "",
    contentKind: document.contentKind ?? "text",
    createdAt,
    updatedAt: document.updatedAt || createdAt,
    usageCount: document.usageCount ?? 0,
    lastUsedAt: document.lastUsedAt ?? ""
  };
}

function normalizeActivityLog(activityLog: ProfileActivity[]): ProfileActivity[] {
  return activityLog
    .filter((entry) => entry && entry.id && entry.kind && entry.label && entry.createdAt)
    .slice(0, 50);
}

function makeDocumentId(value: string): string {
  return `doc-${Date.now()}-${value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "file"}`;
}

function readThemeMode(value: unknown): ThemeMode {
  return value === "light" || value === "dark" || value === "auto" ? value : "auto";
}
