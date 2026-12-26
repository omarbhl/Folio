import { Profiles } from "./Profiles";
import { ProfileSwitcher } from "@/shared/ProfileSwitcher";
import { DocumentLibrary } from "./DocumentLibrary";
import { ImportProfile } from "./ImportProfile";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  BriefcaseBusiness,
  ChevronRight,
  CheckCircle2,
  Clock3,
  FileDown,
  FileText,
  Github,
  GraduationCap,
  Laptop,
  Moon,
  Save,
  Star,
  Sun,
  Tags,
  Trash2,
  UserRound,
} from "lucide-react";
import { HistoryEditor } from "./HistoryEditor";
import { SkillsEditor } from "./SkillsEditor";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PersonalDetails } from "./PersonalDetails";
import { Switch } from "@/components/ui/switch";
import { SettingsNav, navItems, type SectionId } from "./SettingsNav";
import "./settings.css";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Toaster } from "@/components/ui/sonner";
import { OnboardingFlow } from "@/features/onboarding/OnboardingFlow";
import { OptionsLayout } from "@/layouts/options-layout";
import { cn } from "@/lib/utils";
import { addProfileActivity } from "../shared/activity";
import { FolioMark } from "../shared/brand";
import { defaultProfile } from "../shared/defaultProfile";
import {
  exportProfile,
  clearFolioData,
  clearOnboardingDraft,
  getOnboardingDraft,
  getSession,
  manageProfile,
  setEnabled,
  type ProfileIndex,
  type ProfileAction,
  getThemeMode,
  saveOnboardingDraft,
  saveProfile,
  saveThemeMode
} from "../shared/storage";
import { applyThemeMode } from "../shared/theme";
import type {
  FolioProfile,
  OnboardingPath,
  PersonalProfile,
  ProfileDocument,
  ThemeMode
} from "../shared/types";

/* ------------------------------------------------------------------ */
// Constants
/* ------------------------------------------------------------------ */

// Preview the editor with ?settings without completing setup.
const previewSettings = import.meta.env.DEV && new URLSearchParams(location.search).has("settings");

const SECONDS_SAVED_PER_FIELD = 8;
const SECONDS_SAVED_PER_FORM_REVIEW = 20;
const GITHUB_REPO_URL = "https://github.com/omarbhl/Folio";
const CHROME_WEB_STORE_URL = "https://chromewebstore.google.com/detail/cihiibkhfaieiegbhmneibchdmhhdgap?utm_source=item-share-cb";

/* ------------------------------------------------------------------ */
// Component
/* ------------------------------------------------------------------ */

export function OptionsPage() {
  const [index, setIndex] = useState<ProfileIndex>();
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [create, setCreate] = useState(location.hash === "#create-profile");
  const entry = index?.entries.find(item => item.id === index.activeId);
  // Profile & UI State
  const [profile, setProfile] = useState<FolioProfile>(defaultProfile);
  const [hasLoadedProfile, setHasLoadedProfile] = useState(false);
  const [hasSavedProfile, setHasSavedProfile] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(JSON.stringify(defaultProfile));
  const [themeMode, setThemeMode] = useState<ThemeMode>("auto");
  const [activeSection, setActiveSection] = useState<SectionId>(create || location.hash === "#profiles" ? "profiles" : location.hash === "#files" ? "files" : previewSettings ? "personal" : "overview");
  const [editorVersion, setEditorVersion] = useState(0);
  const [pendingSection, setPendingSection] = useState<SectionId | null>(null);

  // Onboarding State
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [onboardingPath, setOnboardingPath] = useState<OnboardingPath>("resume");
  const [isUploadingResume, setIsUploadingResume] = useState(false);
  const [resumeUploadError, setResumeUploadError] = useState("");

  // Dialog State
  const [deleteAllDialogOpen, setDeleteAllDialogOpen] = useState(false);

  const isDirty = JSON.stringify(profile) !== savedSnapshot;
  const isFirstRun = hasLoadedProfile && !hasSavedProfile && !previewSettings;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeSection]);

  /* ------------------------------------------------------------------ */
  // Derived values
  /* ------------------------------------------------------------------ */

  const pendingSectionLabel = navItems.find((item) => item.id === pendingSection)?.label ?? "this section";

  const estimatedSecondsSaved =
    profile.metrics.totalFieldsFilled * SECONDS_SAVED_PER_FIELD +
    profile.metrics.totalFormsFilled * SECONDS_SAVED_PER_FORM_REVIEW;

  const resumeDocuments = useMemo(
    () => profile.documents.filter((document) => document.type === "resume" && (document.fileName || document.name)),
    [profile.documents]
  );

  const defaultResume = resumeDocuments.find(doc => doc.id === profile.preferences.defaultResumeId) ?? resumeDocuments[0];
  const missingContact = !profile.personal.firstName.trim() || !profile.personal.lastName.trim() || !profile.personal.email.trim();
  const overviewRows = [
    { label: "Personal details", value: missingContact ? "Add contact details" : profile.personal.email, icon: UserRound, section: "personal" },
    { label: "Default resume", value: defaultResume?.fileName || defaultResume?.name || "Add a resume", icon: FileText, section: "files" },
    { label: "Experience", value: profile.experience.find(entry => entry.title)?.title || "Add a role", icon: BriefcaseBusiness, section: "experience" },
    { label: "Education", value: profile.education.find(entry => entry.school)?.school || "Add a school", icon: GraduationCap, section: "education" },
    { label: "Skills", value: profile.skills.length ? profile.skills.length + " saved" : "Add skills", icon: Tags, section: "skills" }
  ] as const;

  const activeItem = navItems.find((item) => item.id === activeSection) ?? navItems[0];

  /* ------------------------------------------------------------------ */
  // Effects
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    let cancelled = false;
    Promise.all([getSession(), getOnboardingDraft()]).then(([{ profile: storedProfile, index }, onboardingDraft]) => {
      if (cancelled) return;
      setHasSavedProfile(Boolean(storedProfile));
      if (storedProfile) {
        setIndex(index);
        setProfile(storedProfile);
        setSavedSnapshot(JSON.stringify(storedProfile));
      } else if (onboardingDraft && !previewSettings) {
        setProfile(onboardingDraft.profile);
        setOnboardingStep(onboardingDraft.step <= 2 && onboardingDraft.profile.personal.email ? onboardingDraft.step : 0);
        setOnboardingPath(onboardingDraft.path);
        setSavedSnapshot(JSON.stringify(defaultProfile));
      } else {
        setSavedSnapshot(JSON.stringify(defaultProfile));
      }
      setHasLoadedProfile(true);
    }).catch(() => !cancelled && setLoadError(true));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isFirstRun || (onboardingStep === 0 && !isDirty)) return;
    const timeout = window.setTimeout(() => {
      void saveOnboardingDraft({
        profile,
        step: onboardingStep,
        path: onboardingPath,
        updatedAt: new Date().toISOString()
      }).catch(() => toast.error("Could not save this draft. Keep this tab open."));
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [isFirstRun, isDirty, onboardingPath, onboardingStep, profile]);

  useEffect(() => {
    getThemeMode().then(setThemeMode);
  }, []);

  useEffect(() => applyThemeMode(themeMode), [themeMode]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isDirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

/* ------------------------------------------------------------------ */
  // Handlers
  /* ------------------------------------------------------------------ */

  function updatePersonal(key: keyof PersonalProfile, value: string) {
    setProfile((current) => {
      const personal = { ...current.personal, [key]: value };
      if (key === "firstName" || key === "lastName") {
        const previousGeneratedName = [current.personal.firstName, current.personal.lastName].filter(Boolean).join(" ").trim();
        if (!current.personal.fullName.trim() || current.personal.fullName.trim() === previousGeneratedName) {
          personal.fullName = [personal.firstName, personal.lastName].filter(Boolean).join(" ").trim();
        }
      }
      return { ...current, personal };
    });
  }

  function installSession(index: ProfileIndex, next: FolioProfile) {
    setIndex(index);
    setProfile(next);
    setSavedSnapshot(JSON.stringify(next));
    setHasSavedProfile(true);
    setEditorVersion(value => value + 1);
    setResumeUploadError("");
  }

  // A dirty editor stays bound to its original ID even if the popup switches.
  useEffect(() => {
    if (!index || isDirty || busy || isUploadingResume) return;
    let cancelled = false;
    function refresh() {
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      void getSession().then(session => {
        if (cancelled) return;
        if (!session.profile) location.reload();
        else if (JSON.stringify(session.index) !== JSON.stringify(index) ||
          JSON.stringify(session.profile.metrics) !== JSON.stringify(profile.metrics)) {
          installSession(session.index, session.profile);
        }
      }).catch(() => toast.error("Could not refresh your profiles."));
    }
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [index, isDirty, busy, isUploadingResume, profile.metrics]);

  async function runAction(action: ProfileAction) {
    if (busy || isUploadingResume || isDirty) {
      toast("Save or discard your changes before switching profiles.");
      return false;
    }
    setBusy(true);
    try {
      const session = await manageProfile(action);
      installSession(session.index, session.profile);
      if (action.type === "create" || action.type === "duplicate") setActiveSection("personal");
      toast.success(action.type === "delete" ? "Profile deleted" : action.type === "edit" ? "Profile updated" :
        "Switched to " + session.index.entries.find(item => item.id === session.index.activeId)?.name);
      return true;
    } catch {
      toast.error("Could not update profiles. Check the profile name and available browser storage.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleSave() {
    setBusy(true);
    try {
      const saved = await saveProfile(entry, addProfileActivity(profile, "profileUpdated", "Saved profile changes"));
      if (entry && entry.id !== saved.index.activeId) {
        toast("Saved changes to " + entry.name + ". The popup is using a different profile.");
      }
      setIndex({ ...saved.index, activeId: entry?.id ?? saved.index.activeId });
      setProfile(current => current === profile ? saved.profile : current);
      setHasSavedProfile(true);
      setSavedSnapshot(JSON.stringify(saved.profile));
      if (!entry || entry.id === saved.index.activeId) toast.success("Profile saved", { description: "Your changes are stored in this browser." });
      return true;
    } catch {
      toast.error("Could not save. Check for edits in another tab or low browser storage.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function requestSectionChange(nextSection: SectionId) {
    if (isUploadingResume || busy || nextSection === activeSection) return;
    if (isDirty) {
      setPendingSection(nextSection);
      return;
    }
    setActiveSection(nextSection);
  }

  async function saveAndSwitchSection() {
    const nextSection = pendingSection;
    if (!nextSection) return;
    if (!await handleSave()) return;
    setActiveSection(nextSection);
    setPendingSection(null);
  }

  async function completeOnboarding() {
    if (!await handleSave()) throw new Error("Profile was not saved");
    setActiveSection("overview");
    await clearOnboardingDraft();
  }

  async function handleExport() {
    if (!entry) return;
    const json = await exportProfile(entry.id).catch(() => null);
    if (!json) return toast.error("Could not export this profile.");
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "folio-" + entry.name.replace(/[^\p{L}\p{N}-]+/gu, "-") + ".json";
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Profile exported.");
  }

  async function applyImport(imported: FolioProfile, backup: boolean) {
    const saved = await saveProfile(entry, imported, backup);
    installSession({ ...saved.index, activeId: entry?.id ?? saved.index.activeId }, saved.profile);
    setActiveSection("overview");
    toast.success("Profile imported", { description: "Check your details before using autofill." });
    await clearOnboardingDraft().catch(() => toast.error("Could not clear the old setup draft."));
  }

  async function handleThemeChange(mode: ThemeMode) {
    if (!mode) return;
    setThemeMode(mode);
    await saveThemeMode(mode);
  }

  async function addResumeFiles(files: File[]) {
    if (files.length === 0) return;
    setIsUploadingResume(true);
    setResumeUploadError("");
    try {
      const documents = await Promise.all(files.map(readResumeDocument));
      setProfile((current) => {
        const nextProfile = {
          ...current,
          documents: [...current.documents.filter((document) => document.fileName || document.name), ...documents],
          preferences: { ...current.preferences, defaultResumeId: current.preferences.defaultResumeId || documents[0]?.id || "" }
        };
        return documents.reduce(
          (profileWithActivity, document) =>
            addProfileActivity(profileWithActivity, "documentUploaded", `Uploaded document: ${document.fileName || document.name}`, document.id, document.createdAt),
          nextProfile
        );
      });
      toast.success(documents.length === 1 ? "Resume added" : `${documents.length} resumes added`, {
        description: "Review your resume before saving."
      });
    } catch {
      setResumeUploadError("Use a PDF, TXT, or Markdown file and try again.");
      toast.error("Resume could not be read");
    } finally {
      setIsUploadingResume(false);
    }
  }

  function updateDocument(id: string, updates: Partial<ProfileDocument>) {
    setProfile((current) => {
      const now = new Date().toISOString();
      return {
        ...current,
        documents: current.documents.map((document) => (document.id === id ? { ...document, ...updates, updatedAt: now } : document))
      };
    });
  }

  function deleteDocument(id: string) {
    setProfile((current) => {
      const documents = current.documents.filter((document) => document.id !== id);
      const nextDefaultResumeId =
        current.preferences.defaultResumeId === id
          ? documents.find((document) => document.type === "resume" && (document.fileName || document.name))?.id ?? ""
          : current.preferences.defaultResumeId;
      return { ...current, documents, preferences: { ...current.preferences, defaultResumeId: nextDefaultResumeId } };
    });
    toast.success("Resume removed.");
  }

  function setDefaultResume(id: string) {
    setProfile((current) => ({ ...current, preferences: { ...current.preferences, defaultResumeId: id } }));
    toast.success("Default resume updated.");
  }

  function downloadDocument(fileDocument: ProfileDocument) {
    const href =
      fileDocument.contentKind === "dataUrl"
        ? fileDocument.content
        : URL.createObjectURL(new Blob([fileDocument.content], { type: fileDocument.mimeType || "text/plain" }));
    const link = document.createElement("a");
    link.href = href;
    link.download = fileDocument.fileName || fileDocument.name || "folio-resume";
    link.click();
    if (fileDocument.contentKind !== "dataUrl") URL.revokeObjectURL(href);
  }

  async function handleDeleteAllData() {
    try {
      await clearFolioData();
    } catch {
      toast.error("Could not clear your data. Please try again.");
      return;
    }
    setIndex(undefined);
    setProfile(defaultProfile);
    setThemeMode("auto");
    setOnboardingStep(0);
    setOnboardingPath("resume");
    setActiveSection(previewSettings ? "personal" : "overview");
    setHasSavedProfile(false);
    setSavedSnapshot(JSON.stringify(defaultProfile));
    setDeleteAllDialogOpen(false);
    toast.success("All data deleted", { description: "All local profiles have been cleared." });
  }

  /* ------------------------------------------------------------------ */
  // Render
  /* ------------------------------------------------------------------ */
  if (loadError) return <p role="alert" className="p-6">Folio couldn't open your saved profiles. Reload to try again.</p>;
  if (!hasLoadedProfile) return null;

  const themePicker = (
    <ToggleGroup
      type="single"
      value={themeMode}
      onValueChange={(value) => void handleThemeChange(value as ThemeMode)}
      aria-label="Appearance" className="flex items-center gap-1 rounded-xl border bg-card p-1"
    >
      <ToggleGroupItem value="light" aria-label="Light theme" className="h-10 rounded-lg px-3">
        <Sun size={16} />{!isFirstRun && "Light"}
      </ToggleGroupItem>
      <ToggleGroupItem value="dark" aria-label="Dark theme" className="h-10 rounded-lg px-3">
        <Moon size={16} />{!isFirstRun && "Dark"}
      </ToggleGroupItem>
      <ToggleGroupItem value="auto" aria-label="Auto theme" className="h-10 rounded-lg px-3">
        <Laptop size={16} />{!isFirstRun && "Auto"}
      </ToggleGroupItem>
    </ToggleGroup>
  );

  const activity = (
    <div className="divide-y">
      {profile.metrics.activityLog.length === 0 && (
        <p className="flex items-center gap-3 py-5 text-sm text-muted-foreground"><img src="/assets/folio-mascot-sleeping.png" alt="" className="h-20 w-24 object-contain" />Your profile updates and autofills will appear here.</p>
      )}
      {profile.metrics.activityLog.slice(0, activeSection === "overview" ? 5 : undefined).map(entry => (
        <div key={entry.id} className="flex items-center justify-between gap-4 py-3 text-sm">
          <span className="flex min-w-0 items-center gap-3"><Clock3 size={16} className="shrink-0 text-muted-foreground" /><span className="min-w-0 break-words">{entry.label}</span></span>
          <time className="shrink-0 text-xs text-muted-foreground" dateTime={entry.createdAt}>{formatActivityDate(entry.createdAt)}</time>
        </div>
      ))}
    </div>
  );
  return (
    <OptionsLayout className={isFirstRun ? "mx-auto grid max-w-6xl grid-rows-[auto_1fr] gap-4 px-4 py-5 sm:px-8 sm:pb-14" : "settings-shell"}>
      {isFirstRun ? (
        <>
          <header className="flex min-h-12 flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3.5 max-[860px]:gap-2.5">
              <FolioMark className="h-11 w-11 rounded-[0.8rem] max-[860px]:h-9 max-[860px]:w-9" />
              <div>
                <strong className="block text-xl font-[720] tracking-[-0.045em] text-foreground max-[860px]:text-[1.05rem]">
                  Folio
                </strong>
                <span className="block text-xs text-muted-foreground">Private autofill profile</span>
              </div>
            </div>

            <div className="flex flex-nowrap items-center gap-2 whitespace-nowrap max-[860px]:gap-[0.35rem]">
              {themePicker}
            </div>
          </header>

          <OnboardingFlow
            importAction={<ImportProfile profile={profile} onImport={applyImport} />}
            profile={profile}
            step={onboardingStep}
            resumeName={resumeDocuments[0]?.name || resumeDocuments[0]?.fileName}
            isUploading={isUploadingResume}
            uploadError={resumeUploadError}
            onStepChange={setOnboardingStep}
            onPersonalChange={updatePersonal}
            onEnabledChange={(enabled) => setProfile((current) => ({ ...current, preferences: { ...current.preferences, enabled } }))}
            onFilesSelected={addResumeFiles}
            onComplete={completeOnboarding}
          />
        </>
      ) : (
        <>
          <SettingsNav active={activeSection} onChange={requestSectionChange}
            switcher={index && <ProfileSwitcher index={index} disabled={busy || isUploadingResume}
              onSwitch={id => void runAction({ type: "switch", id })}
              onManage={start => {
                if (isDirty) return requestSectionChange("profiles");
                setCreate(start);
                requestSectionChange("profiles");
              }} />} />
          <main data-editor={activeSection}
            className="mx-auto w-full min-w-0 max-w-6xl px-5 pb-16 sm:px-8 lg:px-12 xl:px-16">
            <header className="sticky top-0 z-10 mb-7 flex items-start justify-between gap-3 border-b bg-background py-6 md:pt-10">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">{activeItem.label}</h1>
                <p className="mt-1.5 text-sm text-muted-foreground">{activeItem.description}</p>
              </div>
              {!isDirty && (activeSection === "overview" || activeSection === "personal") && <ImportProfile profile={profile} onImport={applyImport} />}
              {isDirty ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" className="h-10" onClick={() => {
                  setProfile(JSON.parse(savedSnapshot) as FolioProfile);
                  toast("Unsaved changes discarded.");
                  setEditorVersion(value => value + 1);
                }}>Discard</Button>
                <Button className="h-10 gap-2 px-4" disabled={busy || isUploadingResume} onClick={() => void handleSave()}>
                  <Save />Save changes
                </Button>
                </div>
              ) : hasSavedProfile && activeSection !== "profiles" && activeSection !== "overview" && activeSection !== "personal" && (
                <span className="flex min-h-10 items-center gap-2 text-sm font-medium">
                  <CheckCircle2 className="size-5 text-success" />Saved
                </span>
              )}
            </header>
              <div key={activeSection + editorVersion} data-section={activeSection} className="settings-content grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
                {activeSection === "profiles" && (index
                  ? <Profiles index={index} onAction={runAction} busy={busy} create={create} onClose={() => {
                      setCreate(false);
                      if (location.hash === "#create-profile") history.replaceState(null, "", "#profiles");
                    }} />
                  : <p>Save your first profile to manage profiles.</p>)}
                {/* Overview */}
                {activeSection === "overview" && (
                  <div className="col-span-full grid gap-6">
                    <section className="setup-sky flex items-center justify-between gap-4 overflow-hidden rounded-2xl border px-6 py-5 sm:px-8">
                      <div className="min-w-0">
                        <h2 className="text-2xl font-semibold tracking-tight break-words">
                          {!profile.preferences.enabled ? "Autofill is paused" : missingContact ? "Finish your contact details" :
                            profile.personal.firstName ? "Welcome, " + profile.personal.firstName : "Your profile is ready"}
                        </h2>
                        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                          {!profile.preferences.enabled ? "Enable Folio when you want to fill applications again." :
                            missingContact ? "Add your name and email so Folio can fill common fields." :
                            !defaultResume ? "Add a resume to attach it from the popup, or start with your contact details." :
                            "Open a job application and click Folio to review matching fields before you fill."}
                        </p>
                        <Button className="mt-5 h-10 gap-2" onClick={() => requestSectionChange(!profile.preferences.enabled ? "preferences" : missingContact || defaultResume ? "personal" : "files")}>
                          {!profile.preferences.enabled ? "Open preferences" : missingContact || defaultResume ? "Edit profile" : "Add resume"}<ArrowRight />
                        </Button>
                      </div>
                      <img src="/assets/folio-mascot.png" alt="" className="hidden h-40 w-1/3 object-contain sm:block" />
                    </section>
                    <dl className="grid grid-cols-2 gap-y-4 rounded-xl border bg-card p-4 sm:grid-cols-4">
                      {[
                        ["Forms filled", profile.metrics.totalFormsFilled],
                        ["Fields filled", profile.metrics.totalFieldsFilled],
                        ["Est. hours saved", formatHoursSaved(estimatedSecondsSaved)],
                        ["Resumes", resumeDocuments.length]
                      ].map(([label, value]) => (
                        <div key={label} className="px-2 sm:border-l sm:px-4 sm:first:border-0">
                          <dt className="text-sm text-muted-foreground">{label}</dt>
                          <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="grid gap-8 lg:grid-cols-2">
                      <section className="min-w-0">
                        <h2 className="mb-2">Application details</h2>
                        <div className="divide-y">
                          {overviewRows.map(({ label, icon: Icon, value, section }) => (
                            <button key={section} className="flex min-h-12 w-full items-center gap-2 text-left text-sm hover:text-primary" onClick={() => requestSectionChange(section)}>
                              <Icon size={16} className="shrink-0 text-muted-foreground" />
                              <span className="shrink-0 font-medium">{label}</span>
                              <span className="ml-auto truncate text-muted-foreground">{value}</span>
                              <ChevronRight size={15} className="shrink-0" />
                            </button>
                          ))}
                        </div>
                      </section>
                      <section className="min-w-0">
                        <div className="flex items-center justify-between">
                          <h2>Recent activity</h2>
                          <Button variant="ghost" onClick={() => requestSectionChange("activity")}>View all <ArrowRight /></Button>
                        </div>
                        {activity}
                      </section>
                    </div>
                  </div>
                )}

                {/* Personal */}
                {activeSection === "personal" && (
                  <PersonalDetails personal={profile.personal} change={updatePersonal}
                    update={patch => setProfile(current => ({
                      ...current, personal: { ...current.personal, ...patch }
                    }))} />
                )}
                {activeSection === "files" && (
                  <DocumentLibrary files={resumeDocuments} defaultId={profile.preferences.defaultResumeId}
                    busy={isUploadingResume} error={resumeUploadError} upload={addResumeFiles}
                    update={updateDocument} remove={deleteDocument} chooseDefault={setDefaultResume} download={downloadDocument} />
                )}
                {activeSection === "skills" && (
                  <SkillsEditor skills={profile.skills} change={skills => setProfile(current => {
                    const added = skills.filter(skill => !current.skills.includes(skill));
                    const next = { ...current, skills };
                    return skills.length > current.skills.length
                      ? addProfileActivity(next, "skillAdded", "Added skills: " + added.join(", "))
                      : next;
                  })} />
                )}
                {activeSection === "education" && (
                  <HistoryEditor kind="education" entries={profile.education} dirty={isDirty}
                    onChange={education => setProfile(current => ({ ...current, education }))} />
                )}
                {activeSection === "experience" && (
                  <HistoryEditor kind="experience" entries={profile.experience} dirty={isDirty}
                    onChange={experience => setProfile(current => ({ ...current, experience }))} />
                )}
                {activeSection === "activity" && <div className="col-span-full">{activity}</div>}
                {activeSection === "preferences" && (
                  <div className="col-span-full min-w-0 divide-y">
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-6">
                      <div><h2>Appearance</h2><p className="mt-1 text-sm text-muted-foreground">Auto follows your device theme.</p></div>
                      {themePicker}
                    </div>
                    <div className="flex items-center justify-between gap-4 py-6">
                      <div><Label htmlFor="enabled" className="text-base font-semibold">Enable autofill for all profiles</Label>
                        <p className="mt-1 text-sm text-muted-foreground">Folio checks the current page when you open the popup. You choose when to fill.</p></div>
                      <Switch id="enabled" checked={profile.preferences.enabled}
                        disabled={busy} onCheckedChange={async enabled => {
                          if (!entry) return;
                          setBusy(true);
                          try {
                            await setEnabled(enabled);
                            const next = { ...profile, preferences: { ...profile.preferences, enabled } };
                            setProfile(next);
                            setSavedSnapshot(JSON.stringify(next));
                            setIndex(current => current && { ...current, enabled });
                          } catch {
                            toast.error("Could not update autofill.");
                          } finally {
                            setBusy(false);
                          }
                        }} />
                    </div>
                    <div className="flex flex-wrap gap-3 pt-6">
                      <Button
                        asChild
                        variant="outline"
                        className="h-10 gap-2 px-4"
                      >
                        <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer" aria-label="Star Folio on GitHub">
                          <Github size={16} />
                          <span>Star Folio</span>
                        </a>
                      </Button>
                      <Button
                        asChild
                        variant="outline"
                        className="h-10 gap-2 px-4"
                      >
                        <a href={CHROME_WEB_STORE_URL} target="_blank" rel="noreferrer" aria-label="Rate Folio in the Chrome Web Store">
                          <Star size={16} />
                          <span>Rate us</span>
                        </a>
                      </Button>
                    </div>
                  </div>
                )}
                {/* Data / Settings */}
                {activeSection === "data" && (
                  <div className="col-span-full min-w-0">
                    <section className="settings-row pb-6">
                      <div>
                        <h2>Profile backup</h2>
                        <p>Export a private copy of your profile or review a backup before importing it.</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="outline" className="h-10" onClick={handleExport}>
                          <FileDown />Export JSON
                        </Button>
                        <ImportProfile profile={profile} onImport={applyImport} />
                      </div>
                    </section>
                    <section className="settings-row border-t border-destructive/30 pt-6">
                      <div>
                        <h2>Delete local data</h2>
                        <p>Permanently remove all profiles, documents and activity from this browser. This cannot be undone.</p>
                      </div>
                      <Button variant="destructive" className="h-10" onClick={() => setDeleteAllDialogOpen(true)}>
                        <Trash2 />Delete all my data
                      </Button>
                    </section>
                  </div>
                )}
              </div>
            </main>

          {/* Unsaved Changes Dialog */}
          <AlertDialog open={pendingSection !== null} onOpenChange={(open) => !open && setPendingSection(null)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Save changes before switching?</AlertDialogTitle>
                <AlertDialogDescription>
                  You have unsaved profile updates. Save them locally before opening {pendingSectionLabel}.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep editing</AlertDialogCancel>
                <AlertDialogAction onClick={() => void saveAndSwitchSection()}>Save and switch</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* Delete All Data Dialog */}
          <AlertDialog open={deleteAllDialogOpen} onOpenChange={setDeleteAllDialogOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete all Folio data?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently remove all profiles, resumes, settings, and all stored data from this browser. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => void handleDeleteAllData()}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Delete everything
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}

      <Toaster position="bottom-right" closeButton />
    </OptionsLayout>
  );
}

/* ------------------------------------------------------------------ */
// Helpers
/* ------------------------------------------------------------------ */

function formatHoursSaved(seconds: number): string {
  const hours = seconds / 3600;
  if (hours === 0) return "0";
  if (hours < 10) return hours.toFixed(1).replace(/\.0$/, "");
  return Math.round(hours).toLocaleString();
}

function formatActivityDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "recently";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

async function readResumeDocument(file: File): Promise<ProfileDocument> {
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!file.size || (!isPdf && !/\.(txt|md|markdown)$/i.test(file.name))) throw new Error("Unsupported or empty file");
  const content = isPdf ? await readFileAsDataUrl(file) : await file.text();
  const now = new Date().toISOString();

  return {
    id: makeDocumentId(file.name),
    name: file.name.replace(/\.[^.]+$/, "") || "Resume",
    type: "resume",
    tags: ["resume"],
    fileName: file.name,
    mimeType: file.type || (isPdf ? "application/pdf" : "text/plain"),
    size: file.size,
    content,
    contentKind: isPdf ? "dataUrl" : "text",
    createdAt: now,
    updatedAt: now,
    usageCount: 0,
    lastUsedAt: ""
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result ?? "")));
    reader.addEventListener("error", () => reject(reader.error ?? new Error("Could not read file.")));
    reader.readAsDataURL(file);
  });
}

function makeDocumentId(fileName: string): string {
  const slug = fileName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "resume";
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `doc-${crypto.randomUUID()}`;
  }
  return `doc-${Date.now()}-${slug}`;
}
