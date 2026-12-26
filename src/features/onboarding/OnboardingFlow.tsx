import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, FileText, ShieldCheck, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { FolioProfile, PersonalProfile } from "@/shared/types";

const steps = ["Your details", "Resume", "Review"];
const contact = [
  ["firstName", "First name", "given-name", "text"],
  ["lastName", "Last name", "family-name", "text"],
  ["email", "Email address", "email", "email"],
  ["phone", "Phone (optional)", "tel", "tel"]
] as const;

type SetupProps = {
  importAction: React.ReactNode;
  profile: FolioProfile;
  step: number;
  resumeName?: string;
  isUploading: boolean;
  uploadError?: string;
  onStepChange: (step: number) => void;
  onPersonalChange: (key: keyof PersonalProfile, value: string) => void;
  onEnabledChange: (enabled: boolean) => void;
  onFilesSelected: (files: File[]) => Promise<void>;
  onComplete: () => Promise<void>;
};

export function OnboardingFlow({
  importAction, profile, step, resumeName, isUploading, uploadError, onStepChange,
  onPersonalChange, onEnabledChange, onFilesSelected, onComplete
}: SetupProps) {
  const picker = useRef<HTMLInputElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { firstName, lastName, email, phone } = profile.personal;
  const busy = isUploading || saving;

  function go(next: number) {
    setError("");
    onStepChange(next);
    requestAnimationFrame(() => title.current?.focus());
  }

  async function advance() {
    if (busy) return;
    const problems: Record<string, string> = {};
    if (!firstName.trim()) problems.firstName = "Enter your first name.";
    if (!lastName.trim()) problems.lastName = "Enter your last name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) problems.email = "Enter a valid email address.";
    setErrors(problems);
    const invalid = Object.keys(problems)[0];
    if (invalid) {
      onStepChange(0);
      requestAnimationFrame(() => document.getElementById("setup-" + invalid)?.focus());
      return;
    }
    if (step < 2) return go(step + 1);
    setSaving(true);
    try {
      await onComplete();
    } catch {
      setError("Could not save your profile. Your details are still here. Try again.");
      setSaving(false);
    }
  }

  return (
    <main className="setup mx-auto my-auto grid w-full max-w-[960px] overflow-hidden rounded-2xl border bg-card md:grid-cols-[34%_1fr]" aria-labelledby="setup-title">
      <aside className="setup-sky flex flex-col justify-between gap-5 p-5 md:p-9">
        <ol aria-label="Setup progress" className="flex justify-between gap-2 md:flex-col md:gap-6">
          {steps.map((name, index) => (
            <li key={name} aria-current={index === step ? "step" : undefined}
              className="flex items-center gap-2 text-xs font-medium text-muted-foreground aria-[current=step]:text-foreground md:gap-3 md:text-base">
              <span className="grid size-6 place-items-center rounded-full border border-input text-xs md:size-8">
                {index < step ? <Check className="size-4 text-success" /> : index + 1}
              </span>
              {name}
            </li>
          ))}
        </ol>
        <img alt="" className="hidden h-48 w-full object-contain md:block"
          src={step === 0 ? "/assets/mascot-waving.png" : "/assets/folio-mascot.png"} />
        <p className="hidden items-center gap-2 text-sm text-muted-foreground md:flex"><ShieldCheck size={17} />Stored in this browser</p>
      </aside>
      <form noValidate onSubmit={event => { event.preventDefault(); void advance(); }}
        className="flex min-w-0 flex-col gap-6 p-6 sm:p-9 lg:p-11">
        <header>
          <h1 ref={title} tabIndex={-1} id="setup-title" className="text-2xl font-semibold tracking-tight outline-none">
            {["Set up your profile", "Add a resume", "Check your details"][step]}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {["Enter your details or choose Import JSON below to use a resume with your AI agent.",
              "Choose a resume to attach when a form asks for one. You can add more in Documents.",
              "Folio fills forms only when you ask. You always review and submit them yourself."][step]}
          </p>
        </header>
        {step === 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {contact.map(([key, label, autoComplete, type]) => (
              <div key={key} className="grid gap-2 [&:nth-child(n+3)]:col-span-full">
                <Label htmlFor={"setup-" + key}>{label}</Label>
                <Input id={"setup-" + key} type={type} autoComplete={autoComplete} required={key !== "phone"}
                  value={profile.personal[key]} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? key + "-error" : undefined}
                  onChange={event => {
                    onPersonalChange(key, event.target.value);
                    if (errors[key]) setErrors({ ...errors, [key]: "" });
                  }} />
                {errors[key] && <span className="text-sm text-destructive" id={key + "-error"}>{errors[key]}</span>}
              </div>
            ))}
          </div>
        )}
        {step === 1 && (
          <div className="grid gap-3">
            <input hidden type="file" ref={picker} accept=".pdf,.txt,.md,.markdown" multiple
              onChange={event => {
                void onFilesSelected(Array.from(event.target.files ?? []));
                event.target.value = "";
              }} />
            <button type="button" disabled={busy} data-dragging={dragging}
              onClick={() => picker.current?.click()}
              onDragOver={event => { event.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={event => {
                event.preventDefault();
                setDragging(false);
                if (!busy) void onFilesSelected(Array.from(event.dataTransfer.files));
              }}
              className="flex min-h-44 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-input bg-background p-4 text-sm hover:border-primary data-[dragging=true]:border-primary">
              <Upload className="text-primary" />
              <strong>{isUploading ? "Reading files..." : resumeName ? "Add another resume" : "Drop files here or browse"}</strong>
              <span className="text-muted-foreground">PDF, TXT or Markdown</span>
            </button>
            {uploadError && <p role="alert" className="text-sm text-destructive">{uploadError}</p>}
            {profile.documents.filter(doc => doc.fileName).map(doc => (
              <p key={doc.id} className="flex items-center gap-2 text-sm"><FileText size={16} /><span className="truncate">{doc.fileName}</span></p>
            ))}
          </div>
        )}
        {step === 2 && (
          <div className="divide-y text-sm">
            {[[firstName + " " + lastName, [email, phone].filter(Boolean).join(" / ")],
              ["Resume", resumeName || "Add one later in Documents"]].map(([label, value], index) => (
              <div key={index} className="flex items-center justify-between gap-3 py-4">
                <div className="min-w-0 break-words"><strong>{label}</strong><p className="mt-1 text-muted-foreground">{value}</p></div>
                <Button type="button" variant="ghost" disabled={busy} aria-label={"Edit " + steps[index]} onClick={() => go(index)}>Edit</Button>
              </div>
            ))}
            <div className="flex items-center justify-between py-5">
              <Label htmlFor="setup-enabled">Enable autofill</Label>
              <Switch id="setup-enabled" disabled={busy} checked={profile.preferences.enabled} onCheckedChange={onEnabledChange} />
            </div>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <footer className="mt-auto flex items-center justify-between gap-2 border-t pt-5">
          {step > 0 ? <Button type="button" variant="ghost" disabled={busy} onClick={() => go(step - 1)}><ArrowLeft />Back</Button>
            : importAction}
          <Button type="submit" disabled={busy} className="h-11 gap-2 px-5">
            {saving ? "Saving..." : step === 2 ? "Finish setup" : step === 1 && !resumeName ? "Skip for now" : "Continue"}
            {step === 2 ? <Check /> : <ArrowRight />}
          </Button>
        </footer>
      </form>
    </main>
  );
}
