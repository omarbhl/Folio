import { useRef, useState } from "react";
import { Check, Copy, FileJson, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { FolioProfile } from "@/shared/types";
import { prepareImport, resumePrompt } from "./profileImport";

export function ImportProfile({ profile, onImport }: {
  profile: FolioProfile;
  onImport: (profile: FolioProfile, backup: boolean) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<ReturnType<typeof prepareImport>>();
  const picker = useRef<HTMLInputElement>(null);
  const prompt = useRef<HTMLTextAreaElement>(null);

  async function choose(file: File) {
    setBusy(true);
    setError("");
    try {
      setPending(prepareImport(await file.text(), profile));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to open this file.");
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (!pending) return;
    setBusy(true);
    try {
      await onImport(pending.profile, pending.backup);
      setOpen(false);
    } catch {
      setError("Could not save this file. Check available browser storage and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={value => {
      if (busy) return;
      setPending(undefined);
      setError("");
      setCopied(false);
      setOpen(value);
    }}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="min-h-10 gap-2"><FileJson />Import JSON</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{pending ? "Review your import" : "Import your profile"}</DialogTitle>
          <DialogDescription>
            {pending ? pending.backup ? "This Folio backup replaces the selected profile’s details, files, preferences and activity."
              : "This replaces personal details, experience, education and skills. Existing documents, preferences and activity stay in place."
              : "Choose a Folio backup or create a JSON file from your resume."}
          </DialogDescription>
        </DialogHeader>
        {pending ? (
          <div className="grid gap-4 text-sm">
            <div className="rounded-xl border bg-muted p-4 break-words">
              <strong>{pending.profile.personal.fullName || "Name missing"}</strong>
              <p>{pending.profile.personal.email || "Email missing"}</p>
              <p className="mt-2 text-muted-foreground">{pending.profile.experience.length} roles · {pending.profile.education.length} schools · {pending.profile.skills.length} skills</p>
              {pending.backup && <p>{pending.profile.documents.filter(doc => doc.fileName).length} files</p>}
            </div>
            <details>
              <summary className="cursor-pointer font-medium">Inspect imported details</summary>
              <pre className="mt-2 max-h-52 overflow-auto text-xs break-words whitespace-pre-wrap">{JSON.stringify({
                personal: pending.profile.personal, experience: pending.profile.experience,
                education: pending.profile.education, skills: pending.profile.skills
              }, null, 2)}</pre>
            </details>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" disabled={busy} onClick={() => { setPending(undefined); setError(""); }}>Choose another file</Button>
              <Button disabled={busy} onClick={apply}>{busy ? "Saving..." : "Confirm import"}</Button>
            </div>
          </div>
        ) : (
          <>
            <input ref={picker} type="file" accept=".json,application/json" hidden onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void choose(file);
            }} />
            <Button disabled={busy} className="h-11 gap-2" onClick={() => picker.current?.click()}><Upload />Choose JSON file</Button>
            <div className="grid gap-3 border-t pt-4 text-sm">
              <h3 className="font-semibold">Need a JSON file?</h3>
              <ol className="list-decimal space-y-2 pl-5">
                <li>Copy the prompt and attach your resume in a chat with an AI agent you trust.</li>
                <li>Download <strong>folio-profile.json</strong> from the chat. If you receive plain JSON, save it as a .json file.</li>
                <li>Choose that file above and review it before importing.</li>
              </ol>
              <Button className="h-10 gap-2" variant="secondary" onClick={async () => {
                try {
                  await navigator.clipboard.writeText(resumePrompt);
                  setCopied(true);
                  setError("");
                } catch {
                  prompt.current?.closest("details")?.setAttribute("open", "");
                  prompt.current?.select();
                  setError("Copy the selected prompt manually.");
                }
              }}>{copied ? <Check /> : <Copy />}{copied ? "Prompt copied" : "Copy agent prompt"}</Button>
              <details><summary className="cursor-pointer">Read prompt</summary>
                <Textarea ref={prompt} readOnly aria-label="Resume conversion prompt" className="mt-2 max-h-48 font-mono text-xs" value={resumePrompt} />
              </details>
              <p className="text-xs leading-relaxed text-muted-foreground">Folio sends nothing to an agent. Anything you share in an external chat is subject to that provider’s privacy practices. Attach your resume separately in Documents.</p>
            </div>
          </>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
