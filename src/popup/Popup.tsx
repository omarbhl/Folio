import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronRight, FileText, LoaderCircle, Power, RefreshCw, Settings, ShieldCheck, Zap } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import "./popup.css";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

import { PopupLayout } from "@/layouts/popup-layout";
import { addProfileActivity } from "../shared/activity";
import { FolioMark } from "../shared/brand";
import { isSafeFillMatch, matchFields } from "../shared/fieldMatching";
import { ProfileSwitcher } from "@/shared/ProfileSwitcher";
import { getSession, getThemeMode, manageProfile, setEnabled, updateActivity, type ProfileIndex } from "../shared/storage";
import { applyThemeMode } from "../shared/theme";
import type { DetectedField, DetectedUploadField, FieldMatch, FillResult, FolioProfile, ProfileDocument } from "../shared/types";

type ScanState = "idle" | "scanning" | "ready";
type FillState = "idle" | "filling" | "success" | "error";

const COUNTRY_ALIASES: Record<string, string[]> = {
  "united states": ["US", "USA", "United States of America", "America"],
  "united states of america": ["US", "USA", "United States", "America"],
  usa: ["US", "United States", "United States of America"],
  us: ["USA", "United States", "United States of America"],
  "united kingdom": ["UK", "GB", "Great Britain", "Britain"],
  uk: ["United Kingdom", "GB", "Great Britain"],
  canada: ["CA"],
  morocco: ["MA", "Maroc"],
  france: ["FR"],
  germany: ["DE"],
  spain: ["ES"],
  italy: ["IT"],
  netherlands: ["NL"],
  australia: ["AU"],
  india: ["IN"],
  brazil: ["BR"]
};

const demo = import.meta.env.DEV && new URLSearchParams(location.search).has("preview");

export function Popup() {
  const [session, setSession] = useState<{ index?: ProfileIndex; profile: FolioProfile | null }>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const load = demo ? import("./preview").then(module => ({ profile: module.profile })) : getSession();
    load.then(setSession).catch(() => setFailed(true));
  }, []);
  if (failed) return <PopupLayout className="p-6">Could not open your profiles. Reopen Folio to retry.</PopupLayout>;
  if (!session) return <PopupLayout className="p-6">Opening Folio...</PopupLayout>;
  const active = session.index?.entries.find(item => item.id === session.index?.activeId);
  return <ProfilePopup key={JSON.stringify([active, session.index?.enabled])} initial={session.profile} index={session.index}
    onSwitch={async id => setSession(await manageProfile({ type: "switch", id }))} />;
}

function ProfilePopup({ initial, index, onSwitch }: {
  initial: FolioProfile | null;
  index?: ProfileIndex;
  onSwitch: (id: string) => Promise<void>;
}) {
  const [profile, setProfile] = useState(initial);
  const [switching, setSwitching] = useState(false);
  const [scanState, setScanState] = useState<ScanState>("idle");
  const [detectedFields, setDetectedFields] = useState<DetectedField[]>([]);
  const [uploadFields, setUploadFields] = useState<DetectedUploadField[]>([]);
  const [matches, setMatches] = useState<FieldMatch[]>([]);
  const [review, setReview] = useState(false);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [selectedResumeId, setSelectedResumeId] = useState("");
  const [resumeTagFilter, setResumeTagFilter] = useState("");
  const [status, setStatus] = useState("");
  const [host, setHost] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [fillState, setFillState] = useState<FillState>("idle");

  const isEnabled = profile?.preferences.enabled ?? true;
  const fillableMatches = useMemo(() => matches.filter(isSafeFillMatch), [matches]);
  const resumeDocuments = useMemo(
    () => (profile?.documents ?? []).filter((document) => document.type === "resume" && document.content && document.fileName),
    [profile?.documents]
  );
  const resumeTags = useMemo(() => getDocumentTags(resumeDocuments), [resumeDocuments]);
  const filteredResumeDocuments = useMemo(
    () => (resumeTagFilter ? resumeDocuments.filter((document) => document.tags.includes(resumeTagFilter)) : resumeDocuments),
    [resumeDocuments, resumeTagFilter]
  );
  const selectedResume = useMemo(
    () =>
      filteredResumeDocuments.find((document) => document.id === selectedResumeId) ??
      filteredResumeDocuments.find((document) => document.id === profile?.preferences.defaultResumeId) ??
      filteredResumeDocuments[0] ??
      null,
    [filteredResumeDocuments, profile?.preferences.defaultResumeId, selectedResumeId]
  );
  const canFillPage = isEnabled && (fillableMatches.length > 0 || (uploadFields.length > 0 && selectedResume !== null));
  const hasResumeUpload = isEnabled && uploadFields.length > 0;

  useEffect(() => {
    let removeThemeListener: () => void = () => undefined;
    getThemeMode().then((mode) => {
      removeThemeListener = applyThemeMode(mode);
    });
    return () => removeThemeListener();
  }, []);


  useEffect(() => {
    if (selectedResumeId && filteredResumeDocuments.some((document) => document.id === selectedResumeId)) {
      return;
    }

    setSelectedResumeId(
      filteredResumeDocuments.find((document) => document.id === profile?.preferences.defaultResumeId)?.id ?? filteredResumeDocuments[0]?.id ?? ""
    );
  }, [filteredResumeDocuments, profile?.preferences.defaultResumeId, selectedResumeId]);

  const scanPage = useCallback(async () => {
    if (!profile || !profile.preferences.enabled) {
      setDetectedFields([]);
      setUploadFields([]);
      setMatches([]);
      setScanState("ready");
      setStatus("Folio is off.");
      return;
    }

    setReview(false);
    setBlocked(false);
    setScanState("scanning");
    setFillState("idle");
    setStatus("");
    if (demo) {
      const { fields, uploads } = await import("./preview");
      setHost("jobs.lever.co");
      setDetectedFields(fields);
      setUploadFields(uploads);
      setMatches(matchFields(fields, profile));
      setScanState("ready");
      return;
    }
    void getActiveTabHostname().then(setHost).catch(() => setHost(""));

    try {
      const [response, uploadResponse] = (await Promise.all([
        sendTabMessage({ action: "SCAN_FIELDS" }, true),
        sendTabMessage({ action: "SCAN_RESUME_UPLOADS" }, true)
      ])) as [{ fields?: DetectedField[] }, { fields?: DetectedUploadField[] }];
      const fields = response.fields ?? [];
      const uploads = uploadResponse.fields ?? [];
      const nextMatches = matchFields(fields, profile);
      setDetectedFields(fields);
      setUploadFields(uploads);
      setMatches(nextMatches);
      setScanState("ready");
    } catch (error) {
      setDetectedFields([]);
      setUploadFields([]);
      setMatches([]);
      setScanState("ready");
      setBlocked(true);
    }
  }, [profile]);

  useEffect(() => {
    if (profile && profile.preferences.enabled && scanState === "idle") {
      void scanPage();
    }
  }, [profile, scanPage, scanState]);

  async function fillFields() {
    if (switching || !profile?.preferences.enabled) {
      setStatus("Folio is off.");
      return;
    }

    setReview(false);
    if (demo) {
      setStatus("No form or profile was changed.");
      setFillState("success");
      return;
    }
    const safeMatches = fillableMatches.map((match) => ({
      fieldIndex: match.field.index,
      value: match.value,
      alternatives: getDropdownAlternatives(match, profile)
    }));

    if (safeMatches.length === 0 && (uploadFields.length === 0 || !selectedResume)) {
      setStatus("No matching fields found.");
      return;
    }

    try {
      setFillState("filling");
      setStatus("Filling confident matches…");
      const fieldResult =
        safeMatches.length > 0
          ? ((await sendTabMessage({
              action: "FILL_FIELDS",
              matches: safeMatches,
              overwriteExisting
            }, true)) as FillResult)
          : { filledCount: 0, skippedCount: 0 };
      const resumeResult =
        selectedResume && uploadFields.length > 0
          ? await attachResume(selectedResume)
          : { filledCount: 0, skippedCount: 0 };
      const totalFilled = fieldResult.filledCount + resumeResult.filledCount;
      if (totalFilled > 0 && index) {
        const host = await getActiveTabHostname();
        const now = new Date().toISOString();
        const updated = await updateActivity(index.activeId, current => {
          let nextProfile: FolioProfile = {
            ...current,
            documents: current.documents.map((document) =>
              resumeResult.filledCount > 0 && selectedResume && document.id === selectedResume.id
                ? { ...document, usageCount: document.usageCount + 1, lastUsedAt: now }
                : document
            ),
            metrics: {
              ...current.metrics,
              totalFormsFilled: current.metrics.totalFormsFilled + 1,
              totalFieldsFilled: current.metrics.totalFieldsFilled + totalFilled,
              lastAutofillAt: now
            }
          };
          nextProfile = addProfileActivity(nextProfile, "formFilled", `Autofilled ${totalFilled} item${totalFilled === 1 ? "" : "s"}${host ? ` on ${host}` : ""}`, undefined, now);
          if (resumeResult.filledCount > 0 && selectedResume) {
            nextProfile = addProfileActivity(nextProfile, "documentUsed", `Used document: ${selectedResume.fileName || selectedResume.name}`, selectedResume.id, now);
          }
          return nextProfile;
        });
        setProfile(updated);
      }
      const resumeMessage = resumeResult.filledCount > 0 ? ` Attached ${selectedResume?.fileName || selectedResume?.name}.` : "";
      setStatus(`Filled ${totalFilled} item${totalFilled === 1 ? "" : "s"}.${resumeMessage}`);
      const skipped = fieldResult.skippedCount + resumeResult.skippedCount;
      if (skipped) setStatus(current => current + " " + skipped + " skipped.");
      setFillState(totalFilled ? "success" : "error");
    } catch (error) {
      setStatus("Some fields may have changed. Review the form before trying again.");
      setFillState("error");

    }
  }

  async function attachResume(resume: ProfileDocument): Promise<FillResult> {
    return (await sendTabMessage({
      action: "FILL_RESUME_UPLOAD",
      fieldIndex: uploadFields[0].index,
      fileName: resume.fileName || resume.name || "resume.txt",
      mimeType: resume.mimeType,
      content: resume.content,
      contentKind: resume.contentKind
    }, true)) as FillResult;
  }

  async function toggleExtension(enabled: boolean) {
    if (!profile) {
      return;
    }

    const nextProfile: FolioProfile = {
      ...profile,
      preferences: {
        ...profile.preferences,
        enabled
      }
    };
    try {
      if (index) await setEnabled(enabled);
      setProfile(nextProfile);
    } catch {
      setStatus("Could not update autofill. Try again.");
      return;
    }

    if (!enabled) {
      setDetectedFields([]);
      setUploadFields([]);
      setMatches([]);
      setScanState("ready");
      setStatus("Folio is off.");
      return;
    }

    setScanState("idle");
    setStatus("");
  }

  function openOptions() {
    if (import.meta.env.DEV) {
      window.open("/src/options/index.html", "_blank", "noopener");
      return;
    }
    chrome.runtime.openOptionsPage();
  }

  function manageResumes() {
    window.open("/src/options/index.html" + (import.meta.env.DEV ? "?settings" : "") + "#files", "_blank", "noopener");
  }


  if (!profile) {
    return (
      <PopupLayout>
        <div className="popup-sky flex justify-center py-5">
          <img src="/assets/mascot-waving.png" alt="" className="h-36 object-contain" />
        </div>
        <section className="grid gap-4 p-6">
          <h1 className="text-2xl font-semibold tracking-tight">Welcome to Folio</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">Save your details once. Fill job applications when you choose, then review before submitting.</p>
          <Button className="h-11 gap-2" onClick={openOptions}>Set up my profile <ArrowRight /></Button>
          <PrivacyNote />
        </section>
      </PopupLayout>
    );
  }

  const scanning = isEnabled && scanState !== "ready";
  const busy = switching || scanning || fillState === "filling";
  const count = fillableMatches.length;
  const ready = canFillPage && !blocked && !scanning;
  const done = fillState === "success";
  const title = !isEnabled ? "Autofill paused" : scanning ? "Checking page" : blocked ? "Page unavailable"
    : done ? demo ? "Preview complete" : "Form updated" : fillState === "error" ? "Check the form" : busy ? "Filling form"
    : ready ? "Ready to fill" : hasResumeUpload ? "Resume needed"
    : detectedFields.length ? "No matches" : "No form found";
  const explanation = !isEnabled ? "Turn on Folio to check this page for application fields."
    : scanning ? "Looking for fields that match your profile."
    : blocked ? "Open a job application in a regular website tab, then try again."
    : status || (ready ? "" : hasResumeUpload ? "Add a resume in Documents to fill this upload."
    : detectedFields.length ? "No fields matched your saved details. Check your profile or try another page."
    : "Open an application form, then scan again.");
  const fieldsLabel = count + (count === 1 ? " field" : " fields");

  const showForm = ready && !done;
  const canReview = showForm && count > 0;
  const primaryAction = !isEnabled ? () => void toggleExtension(true)
    : done ? scanPage : ready ? fillFields : hasResumeUpload ? manageResumes
    : detectedFields.length ? openOptions : scanPage;
  const primaryText = !isEnabled ? "Enable autofill" : scanning ? "Checking page..." : busy ? "Filling..."
    : done ? "Scan again" : ready ? count ? "Autofill application" : "Attach resume"
    : hasResumeUpload ? "Manage resumes" : detectedFields.length ? "Open settings" : "Scan again";

  return (
    <PopupLayout>
      <div className="flight">
        <header className="flex items-center">
          <FolioMark className="size-8" />
          <strong className="mr-auto ml-2 text-[25px] font-bold tracking-tight">Folio</strong>
          {isEnabled && (
            <Button variant="ghost" size="icon" aria-label="Scan again" title="Scan again" disabled={busy} onClick={scanPage}>
              <RefreshCw className={scanning ? "motion-safe:animate-spin" : ""} />
            </Button>
          )}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button variant="ghost" size="icon" aria-label="Settings and autofill controls" title="Settings">
                <Settings />
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="end" sideOffset={4} className="popup-actions z-50 rounded-xl border bg-popover p-1 text-sm text-popover-foreground shadow-lg">
                <DropdownMenu.Item onSelect={openOptions}><Settings />Open settings</DropdownMenu.Item>
                <DropdownMenu.Item disabled={busy} onSelect={() => void toggleExtension(!isEnabled)}>
                  <Power />{isEnabled ? "Pause autofill" : "Enable autofill"}
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </header>
        {index && <div className="relative z-10 mt-3">
          <ProfileSwitcher index={index} disabled={switching || fillState === "filling"}
            onSwitch={async id => {
              setSwitching(true);
              try {
                await onSwitch(id);
              } catch {
                setStatus("Could not switch profiles. Reopen Folio to retry.");
                setSwitching(false);
              }
            }}
            onManage={create => window.open("/src/options/index.html" +
              (create ? "#create-profile" : "#profiles"), "_blank", "noopener")} />
        </div>}
        <div className="flight-summary">
          <div className="relative z-10 min-w-0">
            {host && (
              <p className="site-line" title={demo ? "Example site for this preview" : host}>
                <span className={isEnabled && !blocked ? "bg-success" : "bg-muted-foreground"} />
                <span className="truncate">{host}</span>
              </p>
            )}
            <h1 aria-live="polite">{title}</h1>
            {canReview && (
              <div className="matches">
                <span>{fieldsLabel} matched</span>
                <button type="button" aria-expanded={review} aria-controls="matched-details"
                  onClick={() => setReview(!review)}>
                  {review ? "Hide" : "Review"}<ChevronRight aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
          <div className="flight-art" aria-hidden="true">
            <img src={isEnabled && (ready || scanning) ? "/assets/folio-mascot.png" : "/assets/folio-mascot-sleeping.png"} alt="" />
          </div>
        </div>
      </div>
      <section className="popup-controls">
        {explanation && <p role="status" className="mb-4 text-sm leading-relaxed break-words text-muted-foreground">{explanation}</p>}
        {canReview && (
          <dl hidden={!review} id="matched-details" className="mb-4 max-h-40 divide-y overflow-auto rounded-xl border bg-secondary px-3 text-sm">
            {fillableMatches.map(({ field, value }) => (
              <div key={field.index} className="py-2">
                <dt className="text-xs break-words text-muted-foreground">{field.labelText || field.ariaLabel || field.name || field.placeholder || "Field " + (field.index + 1)}</dt>
                <dd className="break-words">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {showForm && hasResumeUpload && (
          <div className="resume-picker">
            <div className="mb-2 flex items-center justify-between">
              <Label htmlFor="resume-upload-select">Resume</Label>
              <button className="manage" type="button" onClick={manageResumes}>Manage</button>
            </div>
            {resumeTags.length > 0 && resumeDocuments.length > 1 && resumeTags.some(tag => !resumeDocuments.every(doc => doc.tags.includes(tag))) && (
              <div className="mb-2 flex gap-1 overflow-auto" aria-label="Filter resumes">
                {["", ...resumeTags].map(tag => (
                  <Button key={tag} aria-pressed={resumeTagFilter === tag} variant={resumeTagFilter === tag ? "secondary" : "ghost"}
                    disabled={busy} size="sm" onClick={() => setResumeTagFilter(tag)}>{tag || "All"}</Button>
                ))}
              </div>
            )}
            {selectedResume ? (
              <Select value={selectedResume.id} disabled={busy} onValueChange={setSelectedResumeId}>
                <SelectTrigger id="resume-upload-select" title={selectedResume.fileName}>
                  <FileText className="size-6 text-primary" strokeWidth={1.65} />
                  <span className="grid min-w-0 flex-1 text-left">
                    <SelectValue>{getResumeLabel(selectedResume)}</SelectValue>
                    <span className="text-xs font-normal text-muted-foreground">{fileDetails(selectedResume)}</span>
                  </span>
                </SelectTrigger>
                <SelectContent className="max-w-[350px]" position="popper">
                  <SelectGroup>
                    {filteredResumeDocuments.map(doc => (
                      <SelectItem key={doc.id} value={doc.id} className="min-h-10 break-all">{getResumeLabel(doc)}</SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            ) : <Button variant="outline" className="h-11 w-full" id="resume-upload-select" onClick={manageResumes}>Add a resume</Button>}
          </div>
        )}
        {canReview && (
          <div className="overwrite-row">
            <Label htmlFor="overwrite" className="text-sm font-medium">Replace existing answers</Label>
            <Switch id="overwrite" checked={overwriteExisting} disabled={busy} onCheckedChange={setOverwriteExisting} />
          </div>
        )}
        <Button className="fill-action" disabled={busy} onClick={primaryAction}>
          {busy ? <LoaderCircle className="motion-safe:animate-spin" /> : showForm ? <Zap /> : null}
          {primaryText}
        </Button>
        <PrivacyNote />
      </section>
    </PopupLayout>
  );
}

function PrivacyNote() {
  return <p className="flex items-center justify-center gap-2 text-[13px] text-muted-foreground"><ShieldCheck size={16} />You review before submitting</p>;
}

function fileDetails(doc: ProfileDocument) {
  const type = doc.fileName.split(".").pop()?.toUpperCase() || "File";
  if (!doc.size) return type;
  const size = doc.size >= 1048576 ? (doc.size / 1048576).toFixed(1) + " MB" : Math.ceil(doc.size / 1024) + " KB";
  return type + " · " + size;
}

async function sendTabMessage(message: unknown, injectContentScript = false): Promise<unknown> {
  const tab = await getActiveTab();
  if (!tab?.id) {
    throw new Error("No active tab found.");
  }

  if (injectContentScript) {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content/contentScript.js"]
    });
  }

  return chrome.tabs.sendMessage(tab.id, message);
}

async function getActiveTab(): Promise<ChromeTab> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function getActiveTabHostname(): Promise<string> {
  const tab = await getActiveTab();
  if (!tab.url) {
    return "";
  }

  try {
    return new URL(tab.url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

function getDropdownAlternatives(match: FieldMatch, profile: FolioProfile | null): string[] | undefined {
  if (!profile) {
    return undefined;
  }

  if (match.profilePath === "personal.country") {
    return [...profile.preferences.countryAliases, ...getCommonCountryAliases(match.value)];
  }

  if (match.profilePath === "personal.city") {
    return profile.preferences.cityAliases;
  }

  return undefined;
}

function getCommonCountryAliases(value: string): string[] {
  return COUNTRY_ALIASES[value.toLowerCase().trim()] ?? [];
}

function getResumeLabel(document: ProfileDocument): string {
  const base = document.fileName.replace(/\.[^.]+$/, "");
  return document.name && document.name !== base ? document.name : document.fileName || "Resume";
}

function getDocumentTags(documents: ProfileDocument[]): string[] {
  return Array.from(new Set(documents.flatMap((document) => document.tags)))
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
}
