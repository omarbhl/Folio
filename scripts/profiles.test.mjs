import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { build } from "esbuild";
import { defaultProfile } from "../src/shared/defaultProfile.ts";

// Bundle the same TypeScript storage module that Vite ships, for production.
async function loadStorage(mode) {
  const bundle = await build({
    entryPoints: ["src/shared/storage.ts"], format: "esm", bundle: true, write: false,
    define: { "import.meta.env.DEV": "false", "import.meta.env.MODE": JSON.stringify(mode) }
  });
  return import("data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].contents).toString("base64"));
}
const storage = await loadStorage("production");
import fixtures from "./sample-build.fixture.json" with { type: "json" };
const { clearFolioData, exportProfile, getSession, manageProfile, saveProfile, setEnabled, updateActivity } = storage;
const identity = { name: "Analyst", color: "Teal", avatar: "Work" };
const legacy = {
  ...defaultProfile, personal: { ...defaultProfile.personal, email: "original@example.com" },
  metrics: { ...defaultProfile.metrics, totalFieldsFilled: 35, totalFormsFilled: 5,
    activityLog: [{ id: "1", label: "Filled", kind: "formFilled", createdAt: "2025-06-01" }] },
  preferences: { ...defaultProfile.preferences, enabled: false, defaultResumeId: "resume1" },
  documents: [{ ...defaultProfile.documents[0], id: "resume1", name: "Resume", content: "test", usageCount: 3 }]
};
let db;
beforeEach(() => {
  db = { "folio.profile": structuredClone(legacy), "folio.theme": "dark" };
  globalThis.chrome = { storage: { local: {
    async get(key) { return structuredClone(key === null ? db : { [key]: db[key] }); },
    async set(values) { Object.assign(db, structuredClone(values)); },
    async remove(keys) { for (const key of [keys].flat()) delete db[key]; }
  } } };
});

test("legacy profile opens without writes and keeps files, pause, metrics, history and theme", async () => {
  chrome.storage.local.set = async () => { throw new Error("quota"); };
  const { index, profile } = await getSession();
  assert.equal(index.entries[0].name, "Default Profile");
  assert.deepEqual(profile.metrics, legacy.metrics);
  assert.deepEqual(profile.preferences, legacy.preferences);
  assert.equal(profile.documents[0].content, "test");
  await assert.rejects(manageProfile({ type: "duplicate", id: index.activeId, identity }), /quota/);
  assert.deepEqual(db, { "folio.profile": legacy, "folio.theme": "dark" });
});

test("duplicate keeps default resume, resets tracking and edits independently", async () => {
  const { index, profile } = await manageProfile({ type: "duplicate", id: "legacy", identity });
  assert.deepEqual(profile.metrics, defaultProfile.metrics);
  assert.equal(profile.documents[0].usageCount, 0);
  assert.equal(profile.documents[0].id, profile.preferences.defaultResumeId);
  profile.documents[0].content = "edited";
  await saveProfile(index.entries[1], profile);
  assert.equal(JSON.parse(await exportProfile(index.activeId)).documents[0].content, "edited");
  assert.deepEqual(db["folio.profile"], legacy);
  await setEnabled(true);
  const original = await manageProfile({ type: "switch", id: "legacy" });
  assert.equal(original.profile.preferences.enabled, true);
  assert.equal(original.profile.documents[0].usageCount, 3);
});

test("old editor targets its original ID and preserves concurrent fills", async () => {
  const { index, profile } = await getSession();
  const blank = await manageProfile({ type: "create", id: "", identity });
  assert.equal(blank.profile.personal.email, "");
  assert.equal(blank.profile.documents.length, 0);
  await updateActivity(index.activeId, latest => {
    latest.metrics.totalFormsFilled++;
    latest.documents[0].usageCount++;
    return latest;
  });
  profile.skills = ["SQL"];
  await saveProfile(index.entries[0], profile);
  await assert.rejects(saveProfile(index.entries[0], profile), /another tab/);
  assert.equal((await getSession()).index.activeId, blank.index.activeId);
  assert.deepEqual((await getSession()).profile.skills, []);
  assert.equal(db["folio.profile"].metrics.totalFormsFilled, 6);
  assert.equal(db["folio.profile"].documents[0].usageCount, 4);
  assert.deepEqual(db["folio.profile"].skills, ["SQL"]);
});

test("deletion selects a survivor, rejects stale saves and never revives a deleted legacy profile", async () => {
  const old = await getSession();
  const created = await manageProfile({ type: "create", id: "", identity });
  await manageProfile({ type: "switch", id: "legacy" });
  await manageProfile({ type: "delete", id: "legacy" });
  await assert.rejects(saveProfile(old.index.entries[0], old.profile));
  assert.equal(db["folio.profile"], undefined);
  assert.equal((await getSession()).index.activeId, created.index.activeId);
  await assert.rejects(manageProfile({ type: "delete", id: created.index.activeId }));
  db.unrelated = true;
  await clearFolioData();
  assert.deepEqual(db, { unrelated: true });
  assert.equal((await getSession()).profile, null);
});

test("fresh setup, concurrent creation, rename and duplicate name guard", async () => {
  db = {};
  const first = await saveProfile(undefined, defaultProfile);
  await Promise.all(["A", "B"].map(name => manageProfile({ type: "create", id: "", identity: { ...identity, name } })));
  const id = first.index.activeId;
  const edited = await manageProfile({ type: "edit", id, identity });
  assert.equal(edited.index.entries.length, 3);
  assert.equal(edited.index.entries[0].color, "Teal");
  await assert.rejects(manageProfile({ type: "create", id: "", identity: { ...identity, name: " analyst " } }));
  await assert.rejects(saveProfile(undefined, defaultProfile));
});

test("unreadable legacy data is never replaced by setup", async () => {
  db["folio.profile"] = { unexpected: true };
  await assert.rejects(getSession());
  await assert.rejects(saveProfile(undefined, defaultProfile));
  assert.deepEqual(db["folio.profile"], { unexpected: true });
});

function seedSamples(realEntries = []) {
  const entries = [...realEntries];
  for (const { entry, profile } of structuredClone(fixtures)) {
    entries.push(entry);
    db["folio.profile." + entry.id] = profile;
  }
  db["folio.profileIndex"] = { entries, samplesAdded: true, activeId: entries[0].id, enabled: false };
  return db["folio.profileIndex"];
}

test("1.3 removes only seeded samples, preserving real profiles, theme, draft and active ID", async () => {
  const original = await getSession();
  const real = { ...identity, name: "Product Designer (Sample)", id: "another", revision: 1 };
  db["folio.profile.another"] = structuredClone(legacy);
  db["folio.onboarding-draft"] = { profile: legacy };
  const before = structuredClone(db);
  const index = seedSamples([...original.index.entries, real]);
  index.entries[2].name += " 2";
  index.activeId = real.id;
  const result = await getSession();
  assert.equal(result.index.activeId, real.id);
  assert.deepEqual(db, { ...before, "folio.profileIndex": {
    activeId: real.id, entries: [...original.index.entries, real], enabled: false
  } });
  chrome.storage.local.set = async () => assert.fail("cleanup must run only once");
  await getSession();
});

test("a selected test profile with autofill activity falls back to a real profile", async () => {
  const { index } = await getSession();
  const seeded = seedSamples(index.entries);
  seeded.activeId = seeded.entries[1].id;
  const sample = db["folio.profile." + seeded.activeId];
  sample.metrics.totalFormsFilled++;
  sample.documents[0].usageCount++;
  sample.preferences.enabled = false;
  sample.metrics.activityLog.unshift({ id: "2", kind: "formFilled", label: "Filled", createdAt: "2026-01-01" });
  const result = await getSession();
  assert.deepEqual(result.index, index);
  assert.deepEqual(db["folio.profile"], legacy);
});

test("sample-only install returns to setup without losing settings", async () => {
  delete db["folio.profile"];
  seedSamples();
  assert.equal((await getSession()).profile, null);
  assert.deepEqual(db, { "folio.theme": "dark" });
  assert.equal((await getSession()).profile, null);
});

test("keeps edited samples and profiles with changed files or personal data", async () => {
  const index = seedSamples();
  index.entries[0].revision++;
  db["folio.profile." + index.entries[1].id].documents[0].content = "Real resume";
  db["folio.profile." + index.entries[2].id].personal.email = "mine@example.org";
  const before = structuredClone(db);
  delete before["folio.profileIndex"].samplesAdded;
  await getSession();
  assert.deepEqual(db, before);
});

test("without the test build marker even an exact match is left untouched", async () => {
  const index = seedSamples();
  delete index.samplesAdded;
  const before = structuredClone(db);
  await getSession();
  assert.deepEqual(db, before);
});

test("failed index write leaves original data intact for a retry", async () => {
  const { index } = await getSession();
  seedSamples(index.entries);
  const before = structuredClone(db);
  chrome.storage.local.set = async () => { throw new Error("storage unavailable"); };
  await assert.rejects(getSession(), /storage unavailable/);
  assert.deepEqual(db, before);
});
